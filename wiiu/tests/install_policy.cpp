#include "../src/install_policy.hpp"
#include <cassert>
int main(){
 using namespace m2wup;
 assert(allowedPackage("CloverStore.wuhb"));
 assert(!allowedPackage("../minute/fw.img"));
 assert(!allowedPackage("hax/test.wps"));
 assert(!allowedPackage("C:/test.rpx"));
 assert(!allowedPackage("test.zip"));
 assert(!eligible("windows","test.rpx","bad"));
}
