import {createContext,useContext,type ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';
export type DeckMotionValues={x:SharedValue<number>;y:SharedValue<number>;reduced:boolean};
const Context=createContext<DeckMotionValues|undefined>(undefined);
export const DeckMotionProvider=Context.Provider;
export const useDeckMotion=()=>useContext(Context);
