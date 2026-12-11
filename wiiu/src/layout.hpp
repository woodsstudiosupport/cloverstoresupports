#pragma once
#include "state.hpp"
namespace m2wup {
enum class Screen { TV, GamePad };
enum class View { Cinematic, Loading, Branding, Offline, Marketplace, Choose, Details, Standby, Upper, Lower };
inline View view(const State& s, Screen screen) {
 const bool tv=screen==Screen::TV;
 if(s.phase==Phase::Offline) return tv?View::Branding:View::Offline;
 if(s.phase==Phase::Loading) return View::Loading;
 if(s.phase!=Phase::Online) return View::Cinematic;
 switch(s.mode){
 case Mode::Standard: return tv?View::Marketplace:s.selected.empty()?View::Choose:View::Details;
 case Mode::GamePad: return tv?View::Standby:View::Marketplace;
 case Mode::DS: return tv?View::Upper:View::Lower;
 }
 return View::Standby;
}
struct Rect { int x,y,w,h; constexpr bool contains(int px,int py) const {return px>=x&&py>=y&&px<x+w&&py<y+h;} };
constexpr Rect switchButton{207,270,440,64};
inline bool touch(State& s,int x,int y) {
 if(view(s,Screen::GamePad)==View::Choose && switchButton.contains(x,y)){s.useGamePad();return true;}
 return false;
}
}
