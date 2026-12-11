#include "../src/layout.hpp"
#include "../src/catalogue.hpp"
#include <cassert>
int main(){
 using namespace m2wup;
 State s;
 assert(view(s,Screen::TV)==View::Cinematic);
 s.connection(true);
 assert(view(s,Screen::GamePad)==View::Choose);
 assert(!touch(s,0,0));
 assert(touch(s,300,300));
 assert(view(s,Screen::TV)==View::Standby);
 s.dsMode(true);
 assert(view(s,Screen::TV)==View::Upper);
 assert(view(s,Screen::GamePad)==View::Lower);
 s.connection(false);
 assert(view(s,Screen::TV)==View::Branding);
 assert(view(s,Screen::GamePad)==View::Offline);
 s.connection(true);
 assert(view(s,Screen::GamePad)==View::Lower);
 assert(installablePlatform("wiiu")&&!installablePlatform("windows"));
 assert(!validDigest("bad"));
}
