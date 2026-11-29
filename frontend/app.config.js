const net = require('node:net');
function publicHttps(value, name) {
 let url;try { url=new URL(value); } catch { throw new Error(`${name} must be a public HTTPS URL`); }
 const host=url.hostname.replace(/^\[|\]$/g,'').toLowerCase();
 if(url.protocol!=='https:'||url.username||url.password||url.hash||host==='localhost'||host.endsWith('.local')||net.isIP(host)||!host.includes('.'))throw new Error(`${name} must use a public HTTPS DNS hostname`);
 return url.href.replace(/\/$/,'');
}
module.exports=({config})=>{
 if(process.env.GAAS_RELEASE_TARGET!=='testflight')return config;
 const bundle=process.env.GAAS_IOS_BUNDLE_IDENTIFIER,project=process.env.EAS_PROJECT_ID;
 if(!bundle||!/^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*){2,}$/.test(bundle))throw new Error('Set the verified GAAS_IOS_BUNDLE_IDENTIFIER');
 if(!project||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(project))throw new Error('Set the existing EAS_PROJECT_ID; do not invent a project ID');
 const api=publicHttps(process.env.EXPO_PUBLIC_API_BASE_URL,'EXPO_PUBLIC_API_BASE_URL');
 const privacy=publicHttps(process.env.GAAS_PRIVACY_URL,'GAAS_PRIVACY_URL');
 const support=publicHttps(process.env.GAAS_SUPPORT_URL,'GAAS_SUPPORT_URL');
 return {...config,name:'GAAS',version:'0.2.0',scheme:'gaas',ios:{...config.ios,bundleIdentifier:bundle,buildNumber:process.env.GAAS_IOS_BUILD_NUMBER||'1',supportsTablet:false,infoPlist:{...config.ios?.infoPlist,ITSAppUsesNonExemptEncryption:false}},extra:{...config.extra,apiBaseUrl:api,privacyUrl:privacy,supportUrl:support,eas:{projectId:project}}};
};
module.exports.publicHttps=publicHttps;
