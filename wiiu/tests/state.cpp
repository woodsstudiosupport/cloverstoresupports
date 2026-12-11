#include "../src/state.hpp"
#include <cassert>
int main(){
 m2wup::State s;
 s.startup(1000); assert(s.phase==m2wup::Phase::Collision);
 s.startup(5000); assert(s.phase==m2wup::Phase::Loading);
 s.connection(true); assert(s.choosePrompt());
 s.selected="app"; s.useGamePad(); assert(!s.choosePrompt());
 s.dsMode(true); assert(s.mode==m2wup::Mode::DS && s.selected=="app");
 s.connection(false); assert(s.phase==m2wup::Phase::Offline);
 s.connection(true); assert(s.mode==m2wup::Mode::DS);
}
