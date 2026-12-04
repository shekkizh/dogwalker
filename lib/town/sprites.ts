/** One cel or a horizontal strip, measured at its native resolution. */
export function sprite(
  path: string,
  frames = 1,
  frameWidth = 100,
  frameHeight = frameWidth,
) {
  return {
    src: '/town/' + path + '.webp',
    frames,
    frameWidth,
    frameHeight,
  } as const;
}

export type Sprite = ReturnType<typeof sprite> & {
  /** Width in Maya-sized cells for group scenes, occupied vehicles and furniture. */
  readonly personCellsWide?: number;
};

export type CharacterDefinition<
  Poses extends Record<string, Sprite> = Record<string, Sprite>,
> = {
  readonly id: string;
  readonly poses: Poses;
};

export function defineCharacter<
  const Id extends string,
  const Poses extends Record<string, Sprite>,
>(id: Id, poses: Poses) {
  return { id, poses } as const;
}

/** The key identifies the placement even when its pose, route or crop stage changes. */
export function spawnAsset<Definition, Options extends object>(
  definition: Definition,
  key: string,
  options: Options,
) {
  return { ...options, definition, key };
}

export function spawnCharacter<
  Definition extends CharacterDefinition,
  Options extends object,
>(definition: Definition, key: string, options: Options) {
  return spawnAsset(definition, key, options);
}
