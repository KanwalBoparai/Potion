import type { LinkingOptions } from "@react-navigation/native";

/**
 * Deep linking config so push notifications + universal links open the
 * right screen.
 *
 * Custom scheme: potion://
 * Universal links: https://potion.app/...
 * App Links (Android): same hosts as iOS, configured in app.json
 *
 * Note: When `expo-linking` is installed, you can also use
 * `Linking.createURL("/")` to derive the dev URL automatically.
 */
export const linking: LinkingOptions<ReactNavigation.RootParamList> = {
  prefixes: [
    "potion://",
    "https://potion.app",
    "https://link.potion.app",
  ],
  config: {
    screens: {
      Loading: "loading",
      Auth: {
        screens: {
          PhoneEntry: "auth/phone",
          OTPVerify: "auth/verify",
        },
      },
      App: {
        screens: {
          Main: {
            screens: {
              Discover: "nearby",
              Matches: "matches",
              Chat: "inbox",
              Venue: "venue",
              Profile: "you",
            },
          },
          RapidFire: "rf/:sessionId",
          ChatDetail: "chat/:matchId",
          VenueAttendees: "venue/:venueId",
          Premium: "perks",
          LikedBy: "liked-by",
        },
      },
    },
  },
};
