#include "renderer.hpp"
#include <whb/proc.h>
#include <vpad/input.h>
#include <coreinit/time.h>
#include <coreinit/thread.h>
int main(){
 WHBProcInit();
 m2wup::Renderer renderer;
 if(!renderer.init()){WHBProcShutdown();return 1;}
 m2wup::State state;
 const auto start=OSGetTime();
 bool touched=false;
 while(WHBProcIsRunning()){
  auto ms=OSTicksToMilliseconds(OSGetTime()-start);
  state.startup(static_cast<unsigned>(ms));
  // Until networking is implemented, report unavailable rather than fake a live store.
  if(state.phase==m2wup::Phase::Loading)state.connection(false);
  VPADStatus pad{};VPADReadError error{};
  if(VPADRead(VPAD_CHAN_0,&pad,1,&error)>0){
   if(pad.trigger&VPAD_BUTTON_PLUS)WHBProcStopRunning();
   if(pad.trigger&VPAD_BUTTON_X)state.dsMode(state.mode!=m2wup::Mode::DS);
   if(pad.trigger&VPAD_BUTTON_Y)state.useGamePad();
   VPADTouchData point{};
   VPADGetTPCalibratedPointEx(VPAD_CHAN_0,VPAD_TP_854X480,&point,&pad.tpNormal);
   if(point.touched&&!touched&&point.validity==VPAD_VALID)m2wup::touch(state,point.x,point.y);
   touched=point.touched;
  }
  renderer.render(state);
  OSSleepTicks(OSMillisecondsToTicks(33));
 }
 renderer.shutdown();WHBProcShutdown();return 0;
}
