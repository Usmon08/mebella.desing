export const sheetMaterialTypes = ['LDSP', 'MDF', 'Akril'];

export function sheetProfile(material, settings) {
  const type = sheetMaterialTypes.find(type => type.toUpperCase() === String(material.type).trim().toUpperCase());
  return type ? settings.sheetProfiles?.[type] : undefined;
}
