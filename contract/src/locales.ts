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
  /** Editor chrome of gallery-style variants (chase): search, camera bar, clothes toggles, footer */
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
