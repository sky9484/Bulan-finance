/**
 * Which ways in are open. Kept apart from the wallet itself, so a page that only needs the words doesn't load any of it.
 * The App ID is public by design: it only says which app this is. The matching secret never comes near this code.
 */
export const PRIVY_APP = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";
export const DOOR_OPEN = !!PRIVY_APP;
