#pragma once
#include <string>
namespace m2wup {
enum class Mode { Standard, GamePad, DS };
enum class Phase { Wii, Collision, Studio, Store, Loading, Online, Offline };
struct Settings {
 bool cinematic=true, rumble=true, sound=true, retry=true, remember=true, animations=true;
 unsigned volume=75;
};
struct State {
 Settings settings;
 Mode mode=Mode::Standard;
 Phase phase=Phase::Wii;
 std::string selected, tab="Discover";
 void startup(unsigned ms) {
 if(phase==Phase::Online || phase==Phase::Offline) return;
 phase=!settings.cinematic || ms>=5000 ? Phase::Loading : ms>=3500 ? Phase::Store : ms>=2000 ? Phase::Studio : ms>=1000 ? Phase::Collision : Phase::Wii;
 }
 void connection(bool reachable) { phase=reachable?Phase::Online:Phase::Offline; }
 void useGamePad() { mode=Mode::GamePad; }
 void dsMode(bool enabled) { mode=enabled?Mode::DS:Mode::Standard; }
 bool choosePrompt() const { return phase==Phase::Online && mode==Mode::Standard && selected.empty(); }
};
constexpr unsigned retrySeconds=30, rumbleMilliseconds=120;
constexpr const char* chooseText="Choose an app on the TV Screen";
constexpr const char* switchText="Use the GamePad instead";
constexpr const char* offlineText="Offline or No Store Available";
}
