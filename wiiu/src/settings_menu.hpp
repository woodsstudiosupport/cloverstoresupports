#pragma once
#include "state.hpp"
namespace m2wup {
constexpr const char* settingNames[]={"Startup cinematic","Startup sound","Collision rumble","Remember display mode","Dual-screen animations","Automatic reconnection","Startup volume","Display mode","Restore defaults"};
constexpr unsigned settingCount=9;
inline void changeSetting(State& s,unsigned index,int direction){
 auto& a=s.settings;
 switch(index){
 case 0:a.cinematic=!a.cinematic;break;
 case 1:a.sound=!a.sound;break;
 case 2:a.rumble=!a.rumble;break;
 case 3:a.remember=!a.remember;break;
 case 4:a.animations=!a.animations;break;
 case 5:a.retry=!a.retry;break;
 case 6:{int v=int(a.volume)+direction*5;a.volume=unsigned(v<0?0:v>100?100:v);break;}
 case 7:s.mode=static_cast<Mode>((int(s.mode)+direction+3)%3);break;
 case 8:a=Settings{};s.mode=Mode::Standard;break;
 }
}
inline std::string settingValue(const State& s,unsigned index){
 const auto& a=s.settings;
 switch(index){
 case 0:return a.cinematic?"On":"Off";
 case 1:return a.sound?"On":"Off";
 case 2:return a.rumble?"On":"Off";
 case 3:return a.remember?"On":"Off";
 case 4:return a.animations?"On":"Off";
 case 5:return a.retry?"On":"Off";
 case 6:return std::to_string(a.volume)+"%";
 case 7:return s.mode==Mode::DS?"DS":s.mode==Mode::GamePad?"GamePad":"Standard";
 default:return "Reset";
 }
}
}
