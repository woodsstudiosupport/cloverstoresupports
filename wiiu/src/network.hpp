#pragma once
#include <curl/curl.h>
#include <string>
#include "catalogue.hpp"
namespace m2wup {
struct Response { bool ok=false; std::string body; std::string error; };
inline size_t receive(char* data,size_t size,size_t count,void* context){
 auto& body=*static_cast<std::string*>(context);
 constexpr size_t limit=8*1024*1024;
 if(size && count>(limit-body.size())/size)return 0;
 const size_t n=size*count;body.append(data,n);return n;
}
inline Response fetch(std::string_view endpoint){
 Response result;
 bool allowed=false;for(auto e:endpoints)if(e==endpoint)allowed=true;
 if(!allowed){result.error="Endpoint not allowed";return result;}
 CURL* curl=curl_easy_init();if(!curl){result.error="curl init failed";return result;}
 const std::string url=std::string(catalogueRoot)+std::string(endpoint);
 curl_easy_setopt(curl,CURLOPT_CAINFO,"/vol/content/ca-bundle.crt");
 curl_easy_setopt(curl,CURLOPT_URL,url.c_str());
 curl_easy_setopt(curl,CURLOPT_CONNECTTIMEOUT,8L);
 curl_easy_setopt(curl,CURLOPT_TIMEOUT,20L);
 curl_easy_setopt(curl,CURLOPT_FOLLOWLOCATION,0L);
 curl_easy_setopt(curl,CURLOPT_SSL_VERIFYPEER,1L);
 curl_easy_setopt(curl,CURLOPT_SSL_VERIFYHOST,2L);
 curl_easy_setopt(curl,CURLOPT_USERAGENT,"CloverStore-M2.WUP/0.1.0");
 curl_easy_setopt(curl,CURLOPT_WRITEFUNCTION,receive);
 curl_easy_setopt(curl,CURLOPT_WRITEDATA,&result.body);
 const auto status=curl_easy_perform(curl);
 long code=0;curl_easy_getinfo(curl,CURLINFO_RESPONSE_CODE,&code);
 result.ok=status==CURLE_OK&&code==200&&!result.body.empty();
 curl_easy_cleanup(curl);
 if(!result.ok){result.error=std::string(endpoint)+": "+curl_easy_strerror(status)+" HTTP "+std::to_string(code);result.body.clear();}
 return result;
}
}
