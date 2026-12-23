import React from 'react';
export const SafeAreaProvider = ({children}) => React.createElement('div', null, children);
export const SafeAreaView = ({children, style, ...rest}) => React.createElement('div', {style}, children);
export const SafeAreaInsetsContext = React.createContext({top:0,bottom:0,left:0,right:0});
export const SafeAreaFrameContext = React.createContext({x:0,y:0,width:390,height:844});
export const useSafeAreaInsets = () => ({top:47,bottom:34,left:0,right:0});
export const useSafeAreaFrame = () => ({x:0,y:0,width:390,height:844});
export const initialWindowMetrics = {insets:{top:47,bottom:34,left:0,right:0},frame:{x:0,y:0,width:390,height:844}};
export default {SafeAreaProvider, SafeAreaView, useSafeAreaInsets, useSafeAreaFrame, initialWindowMetrics};
