import { createNativeStackNavigator } from "@react-navigation/native-stack";
import PhoneEntryScreen from "@/screens/auth/PhoneEntryScreen";
import OTPVerifyScreen from "@/screens/auth/OTPVerifyScreen";
import OnboardingNameScreen from "@/screens/auth/OnboardingNameScreen";
import OnboardingDOBScreen from "@/screens/auth/OnboardingDOBScreen";
import OnboardingPhotosScreen from "@/screens/auth/OnboardingPhotosScreen";
import OnboardingBioScreen from "@/screens/auth/OnboardingBioScreen";
import OnboardingPromptsScreen from "@/screens/auth/OnboardingPromptsScreen";
import OnboardingVoiceScreen from "@/screens/auth/OnboardingVoiceScreen";
import OnboardingPreferencesScreen from "@/screens/auth/OnboardingPreferencesScreen";
import OnboardingPermissionsScreen from "@/screens/auth/OnboardingPermissionsScreen";

export type AuthStackParamList = {
  PhoneEntry: undefined;
  OTPVerify: { phone: string };
  OnboardingName: undefined;
  OnboardingDOB: undefined;
  OnboardingPhotos: undefined;
  OnboardingBio: undefined;
  OnboardingPrompts: undefined;
  OnboardingVoice: undefined;
  OnboardingPreferences: undefined;
  OnboardingPermissions: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="PhoneEntry"
      screenOptions={{ headerShown: false, animation: "slide_from_right" }}
    >
      <Stack.Screen name="PhoneEntry" component={PhoneEntryScreen} />
      <Stack.Screen name="OTPVerify" component={OTPVerifyScreen} />
      <Stack.Screen name="OnboardingName" component={OnboardingNameScreen} />
      <Stack.Screen name="OnboardingDOB" component={OnboardingDOBScreen} />
      <Stack.Screen name="OnboardingPhotos" component={OnboardingPhotosScreen} />
      <Stack.Screen name="OnboardingBio" component={OnboardingBioScreen} />
      <Stack.Screen name="OnboardingPrompts" component={OnboardingPromptsScreen} />
      <Stack.Screen name="OnboardingVoice" component={OnboardingVoiceScreen} />
      <Stack.Screen name="OnboardingPreferences" component={OnboardingPreferencesScreen} />
      <Stack.Screen name="OnboardingPermissions" component={OnboardingPermissionsScreen} />
    </Stack.Navigator>
  );
}
