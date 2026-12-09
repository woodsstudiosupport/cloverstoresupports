from argparse import ArgumentParser
import os
from pathlib import Path
import shutil
import subprocess

ANDROID = Path(__file__).resolve().parent
E3 = ANDROID.parent


def main():
    parser = ArgumentParser(description='Check or build the Clover Store Android targets.')
    parser.add_argument('--check', action='store_true', help='Run source checks without bundling.')
    parser.add_argument('--wear', action='store_true', help='Build the Wear OS target.')
    parser.add_argument('--java-home', type=Path)
    parser.add_argument('--sdk', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--bundletool', type=Path, help='Validate the result with this bundletool JAR.')
    args = parser.parse_args()
    for module in sorted((E3 / 'runtime').glob('*.mjs')):
        subprocess.run(['node', '--check', module], check=True)
    subprocess.run(['node', '--test', *sorted((E3 / 'tests').glob('*.test.mjs'))], check=True)
    if args.check:
        return

    env = os.environ.copy()
    if args.java_home:
        env['JAVA_HOME'] = str(args.java_home.resolve())
    if args.sdk:
        env['ANDROID_HOME'] = str(args.sdk.resolve())
        env['ANDROID_SDK_ROOT'] = env['ANDROID_HOME']
    gradle = shutil.which('gradle')
    if not gradle:
        raise SystemExit('Install Gradle 8.13 and put gradle on PATH.')
    target = 'wear' if args.wear else 'android'
    subprocess.run([gradle, '--no-daemon', f':{target}:bundleRelease'], check=True, cwd=E3, env=env)
    bundle = E3 / target / 'build/outputs/bundle/release' / f'{target}-release.aab'
    if args.bundletool:
        java = Path(env['JAVA_HOME']) / 'bin/java' if 'JAVA_HOME' in env else 'java'
        subprocess.run([java, '-jar', args.bundletool, 'validate', f'--bundle={bundle}'], check=True)
    output = args.output or E3 / ('CloverStore-Wear-3.1.1-unsigned.aab' if args.wear
                                 else 'CloverStore-Android-TV-3.1.1-unsigned.aab')
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.resolve() != bundle.resolve():
        shutil.copyfile(bundle, output)
    print(output)


if __name__ == '__main__':
    main()
