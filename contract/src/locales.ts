/** `%d` / `%s` are filled in order */
export interface UiStrings {
  /** Window title per editor (appearance_display.menu) */
  menus: {
    creation: string;
    clothing: string;
    barber: string;
    tattoo: string;
    surgeon: string;
    pedMenu: string;
    wardrobe: string;
    outfits: string;
    locker: string;
    other: string;
  };
  shell: {
    /** Accessible name of the section rail */
    sections: string;
    groups: { character: string; clothing: string; outfits: string; tattoos: string };
    model: string;
    heritage: string;
    face: string;
    hair: string;
    facialHair: string;
    skin: string;
    makeup: string;
    loading: string;
    loadFailed: string;
    retry: string;
    save: string;
    leave: string;
    saveTitle: string;
    saveBody: string;
    leaveTitle: string;
    leaveBody: string;
    leaveConfirm: string;
    /** "%d changes" */
    changes: string;
    /** "1 change" */
    oneChange: string;
    nothingChanged: string;
    keys: {
      section: string;
      search: string;
      colour: string;
      favourite: string;
      save: string;
      leave: string;
      turn: string;
      orbit: string;
      zoom: string;
      bag: string;
    };
  };
  dock: {
    label: string;
    face: string;
    upper: string;
    full: string;
    legs: string;
    on: string;
    off: string;
    rotate: string;
  };
  grid: {
    search: string;
    all: string;
    favourites: string;
    owned: string;
    /** "%d items" */
    count: string;
    /** "No item matches %s" */
    noResults: string;
    clearSearch: string;
    emptyFavourites: string;
    wearing: string;
    tryingOn: string;
    /** "Colour %d of %d" */
    colour: string;
    colours: string;
    favourite: string;
    unfavourite: string;
    none: string;
    remove: string;
    /** "Item %d" (number fallback for screen readers) */
    item: string;
    /** Search placeholder when pieces have game names */
    searchNames: string;
    showImages: string;
    showNumbers: string;
    /** Numbers mode: the piece stepper's label */
    piece: string;
    /** Numbers mode: the colour stepper's label */
    colour1: string;
    /** "%d of %d" */
    position: string;
    noSuchNumber: string;
  };
  cart: {
    title: string;
    /** "%d pieces, paid when you save" */
    subtitle: string;
    /** "1 piece, paid when you save" */
    oneSubtitle: string;
    empty: string;
    emptyHint: string;
    statuses: { free: string; owned: string; buy: string; missing: string; blocked: string };
    notes: { missing: string; blocked: string };
    storeFee: string;
    total: string;
    account: string;
    accounts: Record<string, string>;
    /** "Put back %s" */
    remove: string;
    clear: string;
    /** "Pay %s" */
    pay: string;
    unavailable: string;
    paymentFailed: string;
    /** "Pay %s?" */
    confirmTitle: string;
    /** "%s is charged to %s." */
    confirmBody: string;
  };
  draft: {
    title: string;
    /** "Saved %s. Keep editing, or start over from your saved look." */
    message: string;
    discard: string;
    discarded: string;
    justNow: string;
    /** "%d min ago" */
    minutes: string;
    /** "%d h ago" */
    hours: string;
  };
  heritage: {
    parents: string;
    resemblance: string;
    skinTone: string;
    third: string;
    thirdHint: string;
    previous: string;
    next: string;
    face: string;
    skin: string;
    /** Toggle: picking a face parent picks the same skin parent */
    linked: string;
  };
  appearance: {
    style: string;
    none: string;
    eyes: string;
    fadeNone: string;
  };
  tattoos: {
    search: string;
    /** "%d applied" */
    appliedCount: string;
    applied: string;
    empty: string;
    emptyApplied: string;
    emptyAppliedHint: string;
    removeAllTitle: string;
    removeAllBody: string;
  };
  outfits: {
    saved: string;
    work: string;
    wear: string;
    saveAs: string;
    name: string;
    overwrite: string;
    overwriteTitle: string;
    overwriteBody: string;
    rename: string;
    renamed: string;
    delete: string;
    /** "Delete %s?" */
    deleteTitle: string;
    deleteBody: string;
    deleted: string;
    code: string;
    codeBody: string;
    codeFailed: string;
    copy: string;
    copied: string;
    import: string;
    importTitle: string;
    codeLabel: string;
    imported: string;
    importFailed: string;
    handOff: string;
    /** "Hand %s to" */
    nearbyTitle: string;
    nearbyEmpty: string;
    nearbyHint: string;
    refresh: string;
    /** "%s m" */
    distance: string;
    /** "Offered to %s" */
    offered: string;
    offerFailed: string;
    takeItem: string;
    issued: string;
    locked: string;
    /** Reasons `appearance_issue_outfit` refused, by error code */
    issueErrors: Record<string, string>;
    actions: string;
    empty: string;
    emptyHint: string;
  };
  model: {
    search: string;
    male: string;
    female: string;
    noResults: string;
  };
  room: {
    /** The look the player came in with, first in the outfits */
    now: string;
    /** The same in a locker room */
    ownClothes: string;
    /** The account cannot pay the total */
    short: string;
    /** Wardrobe without owned pieces */
    emptyWardrobe: string;
    /** Slot without drawables */
    emptySlot: string;
    /** Clears filters and search */
    showAll: string;
    share: string;
  };
  /** Staff mode of the clothing stores */
  staff: {
    title: string;
    /** Under the title while it is on */
    note: string;
    noStore: string;
    done: string;
    sold: string;
    notSold: string;
    /** Filter: only what is not sold */
    onlyHidden: string;
    sellAll: string;
    hideAll: string;
    /** "Take %d pieces off sale?" */
    hideTitle: string;
    hideBody: string;
    /** "%d of %d sold here" */
    count: string;
    arms: string;
    armsBack: string;
    armsNext: string;
    armsSave: string;
    armsReset: string;
    /** Opens name, price and jobs of the chosen piece */
    edit: string;
    pieceBody: string;
    pieceFailed: string;
    name: string;
    price: string;
    /** "Usually %s" */
    usually: string;
    wrongPrice: string;
    colour: string;
    onlyFor: string;
    everybody: string;
    findGroup: string;
    /** Empties every field */
    usual: string;
    save: string;
    /** Mark on a piece that is kept for some jobs */
    limited: string;
    /** Heading of the outfits the store sells */
    storeOutfits: string;
    sellLook: string;
    outfitSaved: string;
    unsell: string;
    /** "Take %s off sale?" */
    unsellTitle: string;
    unsellBody: string;
    outfitErrors: { invalid: string; exists: string; limit: string; notSold: string };
    sources: { forced: string; staff: string; config: string; auto: string; review: string; none: string };
    failed: string;
  };
}

export interface Locales {
  modal: {
    save: {
      title: string;
      description: string;
    };
    exit: {
      title: string;
      description: string;
    };
    accept: string;
    decline: string;
  };
  ped: {
    title: string;
    model: string;
  };
  randomize: string;
  headBlend: {
    title: string;
    shape: {
      title: string;
      firstOption: string;
      secondOption: string;
      mix: string;
    };
    skin: {
      title: string;
      firstOption: string;
      secondOption: string;
      mix: string;
    };
    race: {
      title: string;
      shape: string;
      skin: string;
      mix: string;
    };
  };
  faceFeatures: {
    title: string;
    nose: {
      title: string;
      width: string;
      height: string;
      size: string;
      boneHeight: string;
      boneTwist: string;
      peakHeight: string;
    };
    eyebrows: {
      title: string;
      height: string;
      depth: string;
    };
    cheeks: {
      title: string;
      boneHeight: string;
      boneWidth: string;
      width: string;
    };
    eyesAndMouth: {
      title: string;
      eyesOpening: string;
      lipsThickness: string;
    };
    jaw: {
      title: string;
      width: string;
      size: string;
    };
    chin: {
      title: string;
      lowering: string;
      length: string;
      size: string;
      hole: string;
    };
    neck: {
      title: string;
      thickness: string;
    };
  };
  headOverlays: {
    title: string;
    hair: {
      title: string;
      style: string;
      color: string;
      highlight: string;
      fade: string;
      texture: string;
    };
    opacity: string;
    style: string;
    color: string;
    secondColor: string;
    blemishes: string;
    beard: string;
    eyebrows: string;
    ageing: string;
    makeUp: string;
    blush: string;
    complexion: string;
    sunDamage: string;
    lipstick: string;
    moleAndFreckles: string;
    chestHair: string;
    bodyBlemishes: string;
    addBodyBlemishes?: string;
    eyeColor: string;
  };
  components: {
    title: string;
    drawable: string;
    texture: string;
    mask: string;
    upperBody: string;
    lowerBody: string;
    bags: string;
    shoes: string;
    scarfAndChains: string;
    shirt: string;
    bodyArmor: string;
    decals: string;
    jackets: string;
    head: string;
  };
  props: {
    title: string;
    drawable: string;
    texture: string;
    hats: string;
    glasses: string;
    ear: string;
    watches: string;
    bracelets: string;
  };
  tattoos: {
    title: string;
    items: {
      [key: string]: string;
    };
    apply: string;
    delete: string;
    deleteAll: string;
    opacity: string;
    /** Show a tattoo on the ped before applying it */
    preview: string;
  };
  /** Editor chrome: search, camera and clothes controls, footer, failures */
  editor: {
    title: string;
    subtitle: string;
    search: string;
    selectedOnly: string;
    none: string;
    noResults: string;
    textures: string;
    camera: string;
    cameraBody: string;
    cameraHead: string;
    cameraBottom: string;
    rotateLeft: string;
    rotateRight: string;
    turnAround: string;
    clothes: string;
    clothesHead: string;
    clothesBody: string;
    clothesBottom: string;
    confirm: string;
    saving: string;
    back: string;
    categories: string;
    dismiss: string;
    loadFailed: string;
    updateFailed: string;
    tattooDeclined: string;
    /** Leave without saving (button; the confirmation uses modal.exit) */
    exit: string;
  };
  /** Camera extras: key light, poses, drag hints (features cameraLight, cameraPoses, cameraTurnPed) */
  camera: {
    light: string;
    pose: string;
    poses: { none: string; idle: string; armsOut: string; handsUp: string };
    resetView: string;
    hint: string;
    hintTurnPed: string;
  };
  /** Clothing image grid (feature thumbnails) */
  thumbnails: {
    browse: string;
    close: string;
    none: string;
  };
  /** Outfits inside the editor (feature outfitsInEditor) */
  outfits: {
    title: string;
    empty: string;
    apply: string;
    update: string;
    save: string;
    namePlaceholder: string;
    /** "%d / %d saved" */
    count: string;
    sources: { player: string; job: string; gang: string; starter: string };
    saved: string;
    updated: string;
    errors: { limit: string; exists: string; invalid: string; failed: string; apply: string };
  };
  /** Starter outfits during character creation (feature starterOutfits) */
  starterOutfits: {
    title: string;
    description: string;
  };
  /** Random clothes button (feature randomOutfit) */
  randomOutfit: string;
  /** Clothing as inventory items (feature clothingItems) */
  clothingItems: {
    worn: string;
    owned: string;
    free: string;
    /** "Buy $%d" */
    buy: string;
    missing: string;
    ownedOnly: string;
    takeOff: string;
    cart: string;
    cartEmpty: string;
    fromInventory: string;
    storeFee: string;
    total: string;
    /** "%d piece(s) you don't own will be put back when you save" */
    missingWarning: string;
  };
  /** Strings of the 2.x UI (NUI API 2); keys a server locale lacks fall back to the UI's bundled English */
  ui?: UiStrings;
  /** Face code export / import (feature faceImportExport) */
  faceCode: {
    title: string;
    export: string;
    import: string;
    copy: string;
    copied: string;
    apply: string;
    placeholder: string;
    imported: string;
    errors: { json: string; version: string; shape: string; range: string };
  };
}
