import { Text } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import DiscoverScreen from "@/screens/app/DiscoverScreen";
import MatchesScreen from "@/screens/app/MatchesScreen";
import ChatListScreen from "@/screens/app/ChatListScreen";
import ChatScreen from "@/screens/app/ChatScreen";
import RapidFireScreen from "@/screens/app/RapidFireScreen";
import VenueScreen from "@/screens/app/VenueScreen";
import VenueAttendeesScreen from "@/screens/app/VenueAttendeesScreen";
import ProfileScreen from "@/screens/app/ProfileScreen";
import PremiumScreen from "@/screens/app/PremiumScreen";
import LikedByScreen from "@/screens/app/LikedByScreen";
import { COLORS, SPACING } from "@/utils/theme";

export type AppTabParamList = {
  Discover: undefined;
  Matches: undefined;
  Chat: undefined;
  Venue: undefined;
  Profile: undefined;
};

export type AppStackParamList = {
  Main: undefined;
  RapidFire: { sessionId: string; matchId: string; otherName: string };
  ChatDetail: { matchId: string; otherName: string; otherPhotoUrl: string | null };
  VenueAttendees: { venueId: string; venueName: string };
  Premium: undefined;
  LikedBy: undefined;
};

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.4 }}>{emoji}</Text>;
}

const Tab = createBottomTabNavigator<AppTabParamList>();

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          paddingBottom: SPACING.sm,
          paddingTop: SPACING.xs,
          height: 64,
        },
        tabBarActiveTintColor: COLORS.primaryLight,
        tabBarInactiveTintColor: COLORS.textSubtle,
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen name="Discover" component={DiscoverScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="🔮" focused={focused} /> }} />
      <Tab.Screen name="Matches" component={MatchesScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💜" focused={focused} /> }} />
      <Tab.Screen name="Chat" component={ChatListScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="💬" focused={focused} /> }} />
      <Tab.Screen name="Venue" component={VenueScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="📍" focused={focused} /> }} />
      <Tab.Screen name="Profile" component={ProfileScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

const Stack = createNativeStackNavigator<AppStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={TabNavigator} />
      <Stack.Screen
        name="RapidFire"
        component={RapidFireScreen}
        options={{ animation: "slide_from_bottom", gestureEnabled: false }}
      />
      <Stack.Screen
        name="ChatDetail"
        component={ChatScreen}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="VenueAttendees"
        component={VenueAttendeesScreen}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="LikedBy"
        component={LikedByScreen}
        options={{ animation: "slide_from_right" }}
      />
    </Stack.Navigator>
  );
}
