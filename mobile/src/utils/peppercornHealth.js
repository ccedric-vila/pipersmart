const HEALTH_CLASS_RANGES = {
  A: { minimum: 80, maximum: 100 },
  B: { minimum: 50, maximum: 79 },
  C: { minimum: 0, maximum: 49 },
};

const getPeppercornClassParts = (detectionClass) => (
  String(detectionClass || '').trim().match(/^(0|20|40|60|80|100)-([ABC])$/)
);

export const getPeppercornHealthBand = (detectionClass) => {
  const match = getPeppercornClassParts(detectionClass);
  if (!match) return null;

  return {
    grade: match[2],
    ...HEALTH_CLASS_RANGES[match[2]],
  };
};

export const getPeppercornQualityGrade = (detectionClass) => {
  const match = getPeppercornClassParts(detectionClass);
  if (!match) return null;

  const ripenessLevel = Number(match[1]);
  const healthClass = match[2];
  if (healthClass === 'C' || ripenessLevel <= 40) return 'Commercial';
  if (ripenessLevel === 60) return 'Standard';
  if (healthClass === 'A') return 'Premium';
  return 'Standard';
};
