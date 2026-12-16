import * as THREE from 'three';

export interface ExportMeshEntry {
  name: string;
  mesh: THREE.Mesh;
}

/**
 * Generates a valid Wavefront .obj file string and matching .mtl string
 * from an array of Three.js meshes in world/group coordinates.
 */
export function generateOBJBundle(
  meshes: ExportMeshEntry[],
  materialName = 'AtelierBlox_UGC_Mat',
  textureFileName = 'albedo_map.png'
): { obj: string; mtl: string } {
  const objLines: string[] = [
    '# AtelierBlox 3D UGC Export',
    `mtllib ${materialName}.mtl`,
    '',
  ];

  let vOffset = 1;
  let vtOffset = 1;
  let vnOffset = 1;

  for (const entry of meshes) {
    const geom = entry.mesh.geometry;
    const posAttr = geom.getAttribute('position');
    if (!posAttr) continue;

    const uvAttr = geom.getAttribute('uv');
    const normAttr = geom.getAttribute('normal');
    const indexAttr = geom.getIndex();

    entry.mesh.updateMatrixWorld(true);
    const matrix = entry.mesh.matrixWorld;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);

    objLines.push(`o ${entry.name.replace(/\s+/g, '_')}`);
    objLines.push(`usemtl ${materialName}`);

    const tempPos = new THREE.Vector3();
    const tempNorm = new THREE.Vector3();

    for (let i = 0; i < posAttr.count; i++) {
      tempPos.fromBufferAttribute(posAttr, i).applyMatrix4(matrix);
      objLines.push(`v ${tempPos.x.toFixed(5)} ${tempPos.y.toFixed(5)} ${tempPos.z.toFixed(5)}`);
    }

    if (uvAttr) {
      for (let i = 0; i < uvAttr.count; i++) {
        objLines.push(`vt ${uvAttr.getX(i).toFixed(5)} ${uvAttr.getY(i).toFixed(5)}`);
      }
    }

    if (normAttr) {
      for (let i = 0; i < normAttr.count; i++) {
        tempNorm.fromBufferAttribute(normAttr, i).applyMatrix3(normalMatrix).normalize();
        objLines.push(`vn ${tempNorm.x.toFixed(5)} ${tempNorm.y.toFixed(5)} ${tempNorm.z.toFixed(5)}`);
      }
    }

    const emitFace = (a: number, b: number, c: number) => {
      const fmt = (idx: number) => {
        const v = idx + vOffset;
        const vt = uvAttr ? idx + vtOffset : '';
        const vn = normAttr ? idx + vnOffset : '';
        if (uvAttr && normAttr) return `${v}/${vt}/${vn}`;
        if (uvAttr) return `${v}/${vt}`;
        if (normAttr) return `${v}//${vn}`;
        return `${v}`;
      };
      objLines.push(`f ${fmt(a)} ${fmt(b)} ${fmt(c)}`);
    };

    if (indexAttr) {
      for (let i = 0; i < indexAttr.count; i += 3) {
        emitFace(indexAttr.getX(i), indexAttr.getX(i + 1), indexAttr.getX(i + 2));
      }
    } else {
      for (let i = 0; i < posAttr.count; i += 3) {
        emitFace(i, i + 1, i + 2);
      }
    }

    vOffset += posAttr.count;
    if (uvAttr) vtOffset += uvAttr.count;
    if (normAttr) vnOffset += normAttr.count;
    objLines.push('');
  }

  const mtlLines = [
    '# AtelierBlox Material Definition',
    `newmtl ${materialName}`,
    'Ka 0.1500 0.1500 0.1500',
    'Kd 1.0000 1.0000 1.0000',
    'Ks 0.2500 0.2500 0.2500',
    'Ns 64.0000',
    'd 1.0000',
    `map_Kd ${textureFileName}`,
    'map_Bump normal_map.png',
    'map_Pr roughness_map.png',
  ];

  return {
    obj: objLines.join('\n'),
    mtl: mtlLines.join('\n'),
  };
}
