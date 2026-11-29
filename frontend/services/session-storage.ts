import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';

type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>;removeItem:(key:string)=>Promise<unknown>};
export function createSessionStorage(plain:Storage,secure:Storage,native:boolean):Storage{
 return {
  async getItem(key){
   if(!native||key!=='gaas_session')return plain.getItem(key);
   const saved=await secure.getItem(key);if(saved!==null)return saved;
   const legacy=await plain.getItem(key);if(legacy===null)return null;
   // Preserve the old session if Keychain storage fails; no plaintext fallback.
   await secure.setItem(key,legacy);await plain.removeItem(key);return legacy;
  },
  async setItem(key,value){if(!native||key!=='gaas_session')return plain.setItem(key,value);await secure.setItem(key,value);await plain.removeItem(key);},
  async removeItem(key){if(native&&key==='gaas_session')await secure.removeItem(key);await plain.removeItem(key);}
 };
}
export const sessionStorage=createSessionStorage(AsyncStorage,{
 getItem:key=>SecureStore.getItemAsync(key),
 setItem:(key,value)=>SecureStore.setItemAsync(key,value,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY}),
 removeItem:key=>SecureStore.deleteItemAsync(key)
},Platform.OS!=='web');
