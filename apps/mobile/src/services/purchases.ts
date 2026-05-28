import { Platform } from "react-native";
import Purchases, { type CustomerInfo, type PurchasesPackage } from "react-native-purchases";
import { PREMIUM } from "@potion/shared";

const RC_KEY_IOS = process.env.EXPO_PUBLIC_REVENUECAT_KEY_IOS ?? "";
const RC_KEY_ANDROID = process.env.EXPO_PUBLIC_REVENUECAT_KEY_ANDROID ?? "";

const ENTITLEMENT_ID = "potion_plus";

export function initPurchases(userId: string): void {
  const apiKey = Platform.OS === "ios" ? RC_KEY_IOS : RC_KEY_ANDROID;
  if (!apiKey) return; // No-op in dev without keys configured
  Purchases.configure({ apiKey, appUserID: userId });
}

export async function getCustomerInfo(): Promise<CustomerInfo> {
  return Purchases.getCustomerInfo();
}

export function isActive(customerInfo: CustomerInfo): boolean {
  return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
}

export async function getPotionPlusPackage(): Promise<PurchasesPackage | null> {
  const offerings = await Purchases.getOfferings();
  const offering =
    offerings.all[PREMIUM.REVENUECAT_OFFERING] ?? offerings.current;
  return offering?.monthly ?? null;
}

export async function purchasePotionPlus(): Promise<CustomerInfo> {
  const pkg = await getPotionPlusPackage();
  if (!pkg) throw new Error("Potion Plus is not available right now. Please try again later.");
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}

export async function restorePurchases(): Promise<CustomerInfo> {
  return Purchases.restorePurchases();
}
