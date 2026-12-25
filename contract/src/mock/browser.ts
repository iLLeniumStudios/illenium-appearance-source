// Script build of the mock for built pages (smoke tests, manual checks): scripts/serve.js injects it into every HTML page.
// Query parameters on the loader page persist for the tab, so they still apply after it navigates to the variant:
//   ?mockVariant=<name>  variant appearance_get_ui answers with (default: "default")
//   ?mockDisplay=1       open the menu as soon as the variant reports appearance_ui_ready
//   ?mockGetUi=fail      appearance_get_ui fails, as when Lua never answers (the loader falls back to "default")
//   ?mockClothingItems=shop|wardrobe|free|off   mode of appearanceSettings.clothingItems (feature clothingItems), off: feature off (a classic paid store)
//   ?mockMenu=creation|clothing|barber|tattoo|surgeon|wardrobe|pedMenu|outfits|locker   editor appearance_display opens (NUI API 2)
//   ?mockDraft=1         a restored draft (feature drafts)
//   ?mockApi=6           answer like a 6.x resource (no NUI API 2 fields)
//   ?mockAccounts=cash,bank   accounts the quote offers
//   ?mockAmount=none|some|many   outfits and owned pieces the character has
//   ?mockLatency=400     every answer takes this long (ms); ?mockFail=<callback>,<callback>   these fail
//   ?mockScale=0.8       size of the interface (0.6-1.3)
//   ?mockScene=bright|dark    backdrop for screenshots; ?mockLight=day|night and ?mockAccent=<hex> set the Illume theme
// sessionStorage "illenium-appearance:mock:getUiAnswers" counts the appearance_get_ui requests answered in this tab.
import { installMockNui, mockOptionsFromUrl } from "./index";

const STORAGE_PREFIX = "illenium-appearance:mock:";
const ANSWERS_KEY = STORAGE_PREFIX + "getUiAnswers";
const KEYS = [
  "mockVariant", "mockDisplay", "mockGetUi", "mockClothingItems", "mockMenu", "mockDraft", "mockApi", "mockAccounts",
  "mockAmount", "mockLatency", "mockFail", "mockThumbnails", "mockScene", "mockLight", "mockAccent", "mockScale", "mockRealistic",
];
const params = new URLSearchParams(window.location.search);

for (const key of KEYS) {
  const value = params.get(key);
  if (value !== null) sessionStorage.setItem(STORAGE_PREFIX + key, value);
}

const stored = (key: string) => sessionStorage.getItem(STORAGE_PREFIX + key);
const variant = stored("mockVariant") ?? "default";
const getUiFails = stored("mockGetUi") === "fail";

installMockNui({
  variant,
  ...mockOptionsFromUrl("", stored),
  autoDisplay: stored("mockDisplay") === "1",
  handlers: {
    appearance_get_ui: () => {
      if (getUiFails) throw new Error("mock: appearance_get_ui set to fail");
      sessionStorage.setItem(ANSWERS_KEY, String(Number(sessionStorage.getItem(ANSWERS_KEY) ?? 0) + 1));
      return { variant };
    },
  },
});
