// Web stub — RevenueCat has no web SDK in this project.
// All purchase actions are no-ops on web so the preview can render.
export function initPurchases(_userId: string): void {}

export async function getCustomerInfo(): Promise<any> {
  return { entitlements: { active: {} } };
}

export function isActive(_customerInfo: any): boolean {
  return false;
}

export async function getPotionPlusPackage(): Promise<any | null> {
  return null;
}

export async function purchasePotionPlus(): Promise<any> {
  throw new Error("In-app purchases are not available on web.");
}

export async function restorePurchases(): Promise<any> {
  return { entitlements: { active: {} } };
}
