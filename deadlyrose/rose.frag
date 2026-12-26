#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uVolume;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec3 uEye;
uniform vec3 uTarget;
uniform int uSteps;
uniform int uShadowSteps;
uniform float uTime;
out vec4 fragColor;

const vec3 LO = vec3(-1.3, -2.1, -1.3);
const vec3 HI = vec3(1.3, 1.2, 1.3);
const vec3 LIGHT = vec3(-0.50, 0.95, 0.70);

vec2 field(vec3 p) {
    vec3 uv = (p - LO) / (HI - LO);
    // The first/last samples live at the box endpoints, not half a voxel in.
    vec3 dimensions = vec3(128.0, 192.0, 128.0);
    vec2 value = texture(uVolume, (uv * (dimensions - 1.0) + 0.5) / dimensions).rg;
    return vec2(value.r * 0.70 - 0.04, value.g);
}
vec3 normalAt(vec3 p) {
    float e = 0.012;
    return normalize(vec3(field(p + vec3(e,0,0)).x - field(p - vec3(e,0,0)).x,
                          field(p + vec3(0,e,0)).x - field(p - vec3(0,e,0)).x,
                          field(p + vec3(0,0,e)).x - field(p - vec3(0,0,e)).x) + vec3(1e-6));
}
float shadowAt(vec3 p, vec3 light) {
    float visibility = 1.0;
    float t = 0.04;
    for (int j = 0; j < 48; j++) {
        if (j >= uShadowSteps) break;
        vec3 q = p + light * t;
        if (any(lessThan(q, LO)) || any(greaterThan(q, HI))) break;
        float d = field(q).x;
        visibility = min(visibility, max(0.15, 7.0 * d / t));
        t += clamp(abs(d), 0.025, 0.15);
    }
    return clamp(visibility, 0.15, 1.0);
}
vec3 integrateRay(vec2 offset) {
    vec2 uv = (gl_FragCoord.xy + offset - uCenter) / uResolution.y;
    vec3 forward = normalize(uTarget - uEye);
    vec3 right = normalize(cross(forward, vec3(0,1,0)));
    vec3 up = cross(right, forward);
    vec3 ray = normalize(forward + 0.62 * (uv.x * right + uv.y * up));
    vec3 inverseRay = 1.0 / (ray + vec3(1e-7));
    vec3 a = (LO - uEye) * inverseRay;
    vec3 b = (HI - uEye) * inverseRay;
    vec3 nearV = min(a,b), farV = max(a,b);
    float entry = max(max(nearV.x, nearV.y), nearV.z);
    float exitT = min(min(farV.x, farV.y), farV.z);
    vec3 background = vec3(0.018, 0.013, 0.025);
    background += vec3(0.035, 0.008, 0.02) * exp(-3.0 * dot(uv,uv));
    if (exitT < max(entry, 0.0)) return background;
    float first = max(entry, 0.0);
    float transmittance = 1.0;
    vec3 color = vec3(0);
    vec3 light = normalize(LIGHT);
    // Fixed full-volume quadrature includes rear translucent petals.
    float stepSize = (exitT - first) / float(uSteps);
    for (int i = 0; i < 1024; i++) {
        if (i >= uSteps) break;
        float t = first + (float(i) + 0.5) * stepSize;
        vec3 p = uEye + ray * t;
        vec2 sampleV = field(p);
        if (sampleV.x < 0.018) {
            float density = exp(-max(sampleV.x, 0.0) * 150.0);
            vec3 n = normalAt(p);
            // Double-sided petals: the source consists of thin open surfaces.
            if (dot(n,ray) > 0.0) n = -n;
            float diffuse = max(dot(n,light),0.0);
            float shadow = shadowAt(p + n * 0.03, light);
            float occlusion = 0.0;
            for (int j = 1; j <= 6; j++) {
                float reach = float(j) * 0.035;
                vec3 q = clamp(p + n * reach, LO, HI);
                occlusion += max(0.0, reach - field(q).x) / reach;
            }
            float ambient = clamp(1.0 - occlusion * 0.1, 0.3, 1.0);
            float rim = pow(1.0 - max(dot(n,-ray),0.0),3.0);
            vec3 petal = mix(vec3(0.34,0.006,0.065), vec3(1.0,0.16,0.40), diffuse);
            vec3 leaf = mix(vec3(0.012,0.12,0.055), vec3(0.10,0.62,0.28), diffuse);
            vec3 tint = mix(petal, leaf, smoothstep(0.35,0.65,sampleV.y));
            float vein = 0.92 + 0.08 * sin(95.0 * p.y + 12.0 * sin(p.x * 18.0) + uTime * 0.4);
            vec3 lit = tint * (0.42 * ambient + diffuse * shadow * 0.9) * vein;
            lit += mix(vec3(0.55,0.06,0.22),vec3(0.02,0.12,0.05),sampleV.y) * rim * 0.45;
            float alpha = 1.0 - exp(-density * stepSize * 22.0);
            color += transmittance * alpha * lit;
            transmittance *= 1.0 - alpha;
        }
    }
    color += background * transmittance;
    return color;
}
void main() {
    // Actual 2x2 subpixel supersampling: each ray contributes to the image.
    vec3 color = integrateRay(vec2(-0.25,-0.25));
    color += integrateRay(vec2(0.25,-0.25));
    color += integrateRay(vec2(-0.25,0.25));
    color += integrateRay(vec2(0.25,0.25));
    fragColor = vec4(pow(max(color * 0.25,vec3(0)),vec3(0.78)),1);
}