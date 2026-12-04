import { Box3, Group, Vector3 } from './vendor/three-gltf.mjs';

const sectors = [
    ['energy', '에너지화학', ['저장 터미널', '정유 시설', '석유화학 단지']],
    ['materials', '소재', ['소형 제련소', '수직 정련 설비', '소재 가공 단지']],
    ['industrial', '산업재', ['정비 공방', '생산 공장', '조립 크레인 공장']],
    ['mobility', '모빌리티', ['거리 전시장', '곡면 지붕 전시장', '차량 전시 타워']],
    ['it', '정보기술', ['유리 오피스', '계단형 오피스', '테크 캠퍼스']],
    ['finance', '금융 및 부동산', ['은행 지점', '열주 은행', '원형 홀이 있는 은행 본점']],
    ['consumer', '소비재', ['동네 매장', '백화점', '복합 쇼핑센터']],
    ['health', '헬스케어', ['채광창 진료소', '종합병원', '쌍둥이 병원 타워']],
    ['media', '미디어·콘텐츠', ['동네 스튜디오', '방송국', '방송 타워']],
];

export const buildingCatalog = sectors.flatMap(([sector, sectorName, designs]) =>
    designs.map((name, index) => {
        const variant = index + 1;
        const key = `${sector}-${variant}`;
        return Object.freeze({key, sector, sectorName, name, variant,
            url: new URL(`./models/atlas/${key}.glb`, import.meta.url).href});
    }));

export function getBuildingDesign(sector, variant = 1) {
    const design = buildingCatalog.find(item => item.sector === sector && item.variant === variant);
    if (!design) throw new RangeError(`Unknown building design: ${sector}-${variant}`);
    return design;
}

export function fitBuilding(template, {width, depth}, [widthShare, depthShare] = [.86, .86]) {
    const model = template.clone(true);
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const scale = Math.min(width * widthShare / size.x, depth * depthShare / size.z);
    model.position.sub(new Vector3(center.x, bounds.min.y, center.z));
    const object = new Group();
    object.add(model);
    object.scale.setScalar(scale);
    return {object, scale, center};
}
