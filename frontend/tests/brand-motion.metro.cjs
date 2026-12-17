// Standalone test entry only. Never used by the application export.
const path=require('node:path'),{getDefaultConfig}=require('expo/metro-config');
const root=path.resolve(__dirname,'..'),config=getDefaultConfig(root);
config.projectRoot=root;
config.watchFolders=[path.resolve(root,'../backend/app/config')];
const mocks={'@react-navigation/native':'focus.ts'};
config.resolver.resolveRequest=(context,name,platform)=>context.resolveRequest(
 {...context,preferNativePlatform:platform!=='web'},
 mocks[name]?path.join(__dirname,'motion-fixtures',mocks[name]):
 platform==='web'&&(name==='react-native'||/^react-native-web\/dist\/exports\/useWindowDimensions(?:\/index(?:\.js)?)?$/.test(name))
 ?path.join(__dirname,'motion-fixtures/native.tsx'):
 name.startsWith('@/')?path.join(root,name.slice(2)):name,
 platform
);
module.exports=config;
