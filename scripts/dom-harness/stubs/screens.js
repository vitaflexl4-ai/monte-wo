// Minimal react-native-screens web shim for the DOM render harness only (not shipped).
import React from 'react';
const Pass = ({children}) => React.createElement(React.Fragment, null, children || null);
export const Screen = Pass, ScreenContainer = Pass, ScreenStackHeaderConfig = Pass;
export const screensEnabled = () => false, enableScreens = () => {}, enableFreeze = () => {};
export const useTransitionProgress = () => ({ progress: { value: 0 } });
export default { Screen: Pass, ScreenContainer: Pass, screensEnabled, enableScreens, enableFreeze };
