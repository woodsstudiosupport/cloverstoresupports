#pragma once
#include <string_view>
namespace m2wup {
constexpr std::string_view catalogueRoot="https://raw.githubusercontent.com/woodsstudiosupport/cloverstoresupports/main/";
constexpr std::string_view endpoints[]={"catalogue.json","registry.json","developers.json","reviews.json","releases.json","announcements.json","collections.json"};
constexpr bool installablePlatform(std::string_view platform){return platform=="wiiu";}
constexpr bool validDigest(std::string_view hash){
 if(hash.size()!=64)return false;
 for(char c:hash)if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F')))return false;
 return true;
}
}
