export function createSlopeShadingStage(viewer, options = {}) {
  const {
    fullStrengthGrade = 0.30, // 30% grade = full tint
    strength = 0.6,
    tintColor = new Cesium.Cartesian3(1.0, 0.2, 0.2)
  } = options;

  viewer.scene.globe.depthTestAgainstTerrain = true;

  const fragmentShader = `
    uniform sampler2D colorTexture;
    uniform sampler2D depthTexture;

    uniform float u_fullStrengthGrade;
    uniform float u_strength;
    uniform vec3  u_tintColor;

    varying vec2 v_textureCoordinates;

    void main() {
      vec4 base = texture2D(colorTexture, v_textureCoordinates);

      float depth = czm_readDepth(depthTexture, v_textureCoordinates);
      if (depth >= 1.0) {
        gl_FragColor = base;
        return;
      }

      vec2 px = 1.0 / czm_viewport.zw;

      float dR = czm_readDepth(depthTexture, v_textureCoordinates + vec2(px.x, 0.0));
      float dU = czm_readDepth(depthTexture, v_textureCoordinates + vec2(0.0, px.y));

      vec2 pC = v_textureCoordinates * czm_viewport.zw;
      vec2 pR = (v_textureCoordinates + vec2(px.x, 0.0)) * czm_viewport.zw;
      vec2 pU = (v_textureCoordinates + vec2(0.0, px.y)) * czm_viewport.zw;

      vec4 eC = czm_windowToEyeCoordinates(vec4(pC, depth, 1.0));
      vec4 eR = czm_windowToEyeCoordinates(vec4(pR, dR, 1.0));
      vec4 eU = czm_windowToEyeCoordinates(vec4(pU, dU, 1.0));

      vec3 C = eC.xyz / eC.w;
      vec3 R = eR.xyz / eR.w;
      vec3 U = eU.xyz / eU.w;

      vec3 nEye = normalize(cross(U - C, R - C));
      vec3 nWorld = normalize(czm_inverseViewRotation * nEye);

      vec4 wC4 = czm_inverseView * eC;
      vec3 wC = wC4.xyz / wC4.w;
      vec3 up = normalize(wC);

      float cosA = clamp(dot(nWorld, up), -1.0, 1.0);
      float slopeAngle = acos(cosA);
      float grade = tan(slopeAngle);

      float t = clamp(grade / u_fullStrengthGrade, 0.0, 1.0);

      vec3 tinted = mix(base.rgb, u_tintColor, t * u_strength);
      gl_FragColor = vec4(tinted, base.a);
    }
  `;

  const stage = viewer.scene.postProcessStages.add(
    new Cesium.PostProcessStage({
      name: 'slopeShadingGradient',
      fragmentShader,
      uniforms: {
        u_fullStrengthGrade: fullStrengthGrade,
        u_strength: strength,
        u_tintColor: tintColor
      }
    })
  );

  return stage;
}