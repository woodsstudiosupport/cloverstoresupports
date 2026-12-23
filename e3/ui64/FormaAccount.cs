using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace CloverStore.UI64;

// Only the real Forma HTTPS origin receives credentials/tokens; WebView2 never
// receives them. Public native client, no embedded client secret.
internal sealed class FormaAccount
{
    private const string Issuer = "https://formaaccount.pages.dev";
    private const string Client = "forma-clover-store-windows";
    private const string Redirect = "http://127.0.0.1:53783/callback";
    private static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
    { Timeout = TimeSpan.FromSeconds(20), MaxResponseContentBufferSize = 256 * 1024 };
    private readonly string file = Path.Combine(DesktopActions.DataDirectory, "forma-preview.dpapi");
    private readonly SemaphoreSlim gate = new(1, 1);
    private sealed record Session(string Subject, string RefreshToken);
    public sealed record Profile(string Name, string Username);
    private sealed class Rejected : Exception { }
    private static string B64(byte[] value) => Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Decode(string value)
    {
        var s = value.Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(s.PadRight((s.Length + 3) / 4 * 4, '='));
    }
    private static string RandomValue() => B64(RandomNumberGenerator.GetBytes(32));
    private static bool Equal(string a, string b) => CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
    private static string Required(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String &&
        v.GetString() is string s && s.Length > 0 && s.Length <= 16384 ? s : throw new Rejected();
    private static string Optional(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : "";
    private static string Query(Dictionary<string, string> fields) =>
        string.Join("&", fields.Select(kv => Uri.EscapeDataString(kv.Key) + "=" + Uri.EscapeDataString(kv.Value)));
    private static async Task<JsonElement> RequestAsync(string path, Dictionary<string, string>? data, string? bearer, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(data == null ? HttpMethod.Get : HttpMethod.Post, Issuer + path);
        if (data != null) request.Content = new FormUrlEncodedContent(data);
        if (bearer != null) request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", bearer);
        using var response = await Http.SendAsync(request, ct);
        if (response.StatusCode == HttpStatusCode.Unauthorized || response.StatusCode == HttpStatusCode.BadRequest || response.StatusCode == HttpStatusCode.Forbidden) throw new Rejected();
        response.EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        return json.RootElement.Clone();
    }
    private async Task<string> VerifyIdentity(string jwt, string? nonce, CancellationToken ct)
    {
        var p = jwt.Split('.');
        if (p.Length != 3) throw new Rejected();
        using var header = JsonDocument.Parse(Decode(p[0]));
        using var payload = JsonDocument.Parse(Decode(p[1]));
        var h = header.RootElement;
        if (Required(h, "alg") != "ES256") throw new Rejected();
        var kid = Required(h, "kid");
        var jwks = await RequestAsync("/api/auth/jwks", null, null, ct);
        var matches = jwks.GetProperty("keys").EnumerateArray().Where(k => Optional(k, "kid") == kid && Optional(k, "kty") == "EC" && Optional(k, "crv") == "P-256").ToArray();
        if (matches.Length != 1) throw new Rejected();
        var k = matches[0];
        using var ec = ECDsa.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = Decode(Required(k, "x")), Y = Decode(Required(k, "y")) } });
        if (!ec.VerifyData(Encoding.ASCII.GetBytes(p[0] + "." + p[1]), Decode(p[2]), HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation)) throw new Rejected();
        var claims = payload.RootElement;
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var aud = claims.GetProperty("aud");
        bool audience = aud.ValueKind == JsonValueKind.String ? aud.GetString() == Client :
            aud.ValueKind == JsonValueKind.Array && aud.GetArrayLength() == 1 && aud[0].GetString() == Client;
        if (!audience || Required(claims, "iss") != Issuer ||
            claims.GetProperty("exp").GetInt64() <= now || claims.GetProperty("iat").GetInt64() > now + 60 ||
            (claims.TryGetProperty("nbf", out var nbf) && nbf.GetInt64() > now) ||
            (nonce != null && !Equal(Required(claims, "nonce"), nonce))) throw new Rejected();
        return Required(claims, "sub");
    }
    private async Task<(Session Session, Profile Profile)> CheckTokens(JsonElement token, string? expected, string? nonce, CancellationToken ct)
    {
        if (!string.Equals(Required(token, "token_type"), "Bearer", StringComparison.OrdinalIgnoreCase)) throw new Rejected();
        string refresh = Required(token, "refresh_token"), access = Required(token, "access_token");
        string? subject = expected;
        if (token.TryGetProperty("id_token", out var id))
        {
            var verified = await VerifyIdentity(id.GetString() ?? "", nonce, ct);
            if (subject != null && subject != verified) throw new Rejected();
            subject = verified;
        }
        else if (nonce != null) throw new Rejected();
        if (subject == null) throw new Rejected();
        var user = await RequestAsync("/api/auth/oauth2/userinfo", null, access, ct);
        if (Required(user, "sub") != subject) throw new Rejected();
        var name = Optional(user, "name");
        var username = Required(user, "preferred_username");
        if (username.Length > 24 || username.Length < 3 || !System.Text.RegularExpressions.Regex.IsMatch(username, "^[a-zA-Z0-9][a-zA-Z0-9_.]{2,23}$")) throw new Rejected();
        return (new Session(subject, refresh), new Profile(name.Length == 0 ? "Forma Account" : name, username));
    }
    private FileStream Lock()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        return new FileStream(file + ".lock", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
    }
    private Session? Load()
    {
        if (!File.Exists(file)) return null;
        try
        {
            var bytes = ProtectedData.Unprotect(File.ReadAllBytes(file), null, DataProtectionScope.CurrentUser);
            try { return JsonSerializer.Deserialize<Session>(bytes); }
            finally { CryptographicOperations.ZeroMemory(bytes); }
        }
        catch (CryptographicException) { File.Delete(file); return null; }
        catch (JsonException) { File.Delete(file); return null; }
    }
    private void Save(Session session)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(session);
        try { File.WriteAllBytes(file + ".tmp", ProtectedData.Protect(bytes, null, DataProtectionScope.CurrentUser)); File.Move(file + ".tmp", file, true); }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }
    public async Task<Profile?> RestoreAsync(CancellationToken ct)
    {
        await gate.WaitAsync(ct);
        try
        {
            using var locked = Lock();
            var saved = Load(); if (saved == null) return null;
            try
            {
                var t = await RequestAsync("/api/auth/oauth2/token", new() { ["grant_type"] = "refresh_token", ["client_id"] = Client, ["refresh_token"] = saved.RefreshToken }, null, ct);
                var result = await CheckTokens(t, saved.Subject, null, ct);
                Save(result.Session); return result.Profile;
            }
            catch (Rejected) { File.Delete(file); return null; }
        }
        finally { gate.Release(); }
    }
    public async Task<Profile> SignInAsync(CancellationToken ct)
    {
        await gate.WaitAsync(ct);
        try
        {
            using var locked = Lock();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct); timeout.CancelAfter(TimeSpan.FromMinutes(5));
            var flowCt = timeout.Token;
            var verifier = RandomValue(); var state = RandomValue(); var nonce = RandomValue();
            string challenge = B64(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
            var url = Issuer + "/api/auth/oauth2/authorize?" + Query(new()
            { ["client_id"] = Client, ["response_type"] = "code", ["redirect_uri"] = Redirect, ["scope"] = "openid profile offline_access",
              ["state"] = state, ["nonce"] = nonce, ["code_challenge"] = challenge, ["code_challenge_method"] = "S256" });
            var listener = new TcpListener(IPAddress.Loopback, 53783);
            listener.Server.ExclusiveAddressUse = true;
            listener.Start();
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                while (true)
                {
                    using var socket = await listener.AcceptTcpClientAsync(flowCt);
                    using var stream = socket.GetStream();
                    using var readTimeout = CancellationTokenSource.CreateLinkedTokenSource(flowCt); readTimeout.CancelAfter(TimeSpan.FromSeconds(5));
                    Dictionary<string,string>? fields;
                    try { fields = await ReadCallback(stream, readTimeout.Token); }
                    catch (OperationCanceledException) when (!flowCt.IsCancellationRequested) { continue; }
                    catch (IOException) { continue; }
                    if (fields == null || !fields.TryGetValue("state", out var returned) || !Equal(state, returned) ||
                        (fields.TryGetValue("iss", out var issuer) && issuer != Issuer))
                    { await Reply(stream, false, flowCt); continue; }
                    if (!fields.TryGetValue("code", out var code) || fields.ContainsKey("error"))
                    { await Reply(stream, false, flowCt); throw new Rejected(); }
                    try
                    {
                        var token = await RequestAsync("/api/auth/oauth2/token", new() { ["grant_type"] = "authorization_code", ["client_id"] = Client, ["code"] = code, ["code_verifier"] = verifier, ["redirect_uri"] = Redirect }, null, flowCt);
                        var result = await CheckTokens(token, null, nonce, flowCt);
                        Save(result.Session); await Reply(stream, true, flowCt); return result.Profile;
                    }
                    catch { await Reply(stream, false, flowCt); throw; }
                }
            }
            finally { listener.Stop(); }
        }
        finally { gate.Release(); }
    }
    private static async Task<Dictionary<string,string>?> ReadCallback(NetworkStream stream, CancellationToken ct)
    {
        var bytes = new byte[8192];
        int count = 0; string header = "";
        while (count < bytes.Length)
        {
            int n = await stream.ReadAsync(bytes.AsMemory(count), ct); if (n == 0) return null; count += n;
            header = Encoding.ASCII.GetString(bytes, 0, count);
            if (header.Contains("\r\n\r\n")) break;
        }
        if (!header.Contains("\r\n\r\n")) return null;
        var lines = header.Split("\r\n");
        var request = lines[0].Split(' ');
        if (request.Length != 3 || request[0] != "GET" || !request[1].StartsWith("/callback?", StringComparison.Ordinal) ||
            !lines.Skip(1).Any(l => string.Equals(l.Trim(), "Host: 127.0.0.1:53783", StringComparison.OrdinalIgnoreCase))) return null;
        var result = new Dictionary<string,string>(StringComparer.Ordinal);
        foreach (var pair in request[1]["/callback?".Length..].Split('&'))
        {
            int eq = pair.IndexOf('='); if (eq < 1) return null;
            if (!result.TryAdd(Uri.UnescapeDataString(pair[..eq]), Uri.UnescapeDataString(pair[(eq + 1)..]))) return null;
        }
        return result;
    }
    private static async Task Reply(NetworkStream stream, bool success, CancellationToken ct)
    {
        string body = success ? "Forma approved. You can return to Clover Store." : "Forma sign-in did not complete. Return to Clover Store.";
        string text = "HTTP/1.1 " + (success ? "200 OK" : "400 Bad Request") + "\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'\r\nConnection: close\r\nContent-Length: " + Encoding.UTF8.GetByteCount(body) + "\r\n\r\n" + body;
        try { await stream.WriteAsync(Encoding.UTF8.GetBytes(text), ct); } catch (IOException) { } catch (OperationCanceledException) { }
    }
    public async Task<bool> SignOutAsync(CancellationToken ct)
    {
        await gate.WaitAsync(ct);
        try
        {
            using var locked = Lock();
            var saved = Load(); File.Delete(file);
            if (saved == null) return true;
            try { await RequestAsync("/api/auth/oauth2/revoke", new() { ["client_id"] = Client, ["token"] = saved.RefreshToken, ["token_type_hint"] = "refresh_token" }, null, ct); return true; }
            catch { return false; }
        }
        finally { gate.Release(); }
    }
}
