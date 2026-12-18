// Script build of the mock for built pages (smoke tests, manual checks): scripts/serve.js injects it into every HTML page.
// Query parameters on the loader page persist for the tab, so they still apply after it navigates to the variant:
//   ?mockVariant=<name>  variant appearance_get_ui answers with (default: "default")
//   ?mockDisplay=1       open the menu as soon as the variant reports appearance_ui_ready
//   ?mockGetUi=fail      appearance_get_ui fails, as when Lua never answers (the loader falls back to "default")
//   ?mockClothingItems=shop|wardrobe|free|off   mode of appearanceSettings.clothingItems (feature clothingItems), off: none
// sessionStorage "illenium-appearance:mock:getUiAnswers" counts the appearance_get_ui requests answered in this tab.
import { installMockNui } from "./index";
import { mockClothingItems } from "./clothingItems";
import type { ClothingItemsMode } from "../clothingItems";

const STORAGE_PREFIX = "illenium-appearance:mock:";
const ANSWERS_KEY = STORAGE_PREFIX + "getUiAnswers";
const params = new URLSearchParams(window.location.search);

for (const key of ["mockVariant", "mockDisplay", "mockGetUi", "mockClothingItems"]) {
  const value = params.get(key);
  if (value !== null) sessionStorage.setItem(STORAGE_PREFIX + key, value);
}

const variant =
  sessionStorage.getItem(STORAGE_PREFIX + "mockVariant") ?? "default";
const getUiFails =
  sessionStorage.getItem(STORAGE_PREFIX + "mockGetUi") === "fail";

const clothingItemsMode =
  sessionStorage.getItem(STORAGE_PREFIX + "mockClothingItems") ?? "shop";

installMockNui({
  variant,
  clothingItems:
    clothingItemsMode === "off"
      ? null
      : mockClothingItems(clothingItemsMode as ClothingItemsMode),
  autoDisplay: sessionStorage.getItem(STORAGE_PREFIX + "mockDisplay") === "1",
  handlers: {
    appearance_get_ui: () => {
      if (getUiFails) throw new Error("mock: appearance_get_ui set to fail");
      sessionStorage.setItem(
        ANSWERS_KEY,
        String(Number(sessionStorage.getItem(ANSWERS_KEY) ?? 0) + 1),
      );
      return { variant };
    },
  },
});
