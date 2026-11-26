/**
 * Futuristic ESP32 Robotic Car 3D Model
 * Built with Three.js
 * Features: PBR Materials, Holographic Effects, Antigravity Animation
 */

import * as THREE from 'https://cdn.skypack.dev/three@0.132.2';
import { OrbitControls } from 'https://cdn.skypack.dev/three@0.132.2/examples/jsm/controls/OrbitControls.js';

class RobotShowcase {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) return;

        this.scene = new THREE.Scene(); 
        this.scene.background = new THREE.Color(0x05080a);
        
        // Wait for container to have dimensions
        if (this.container.clientWidth === 0) {
            const checkSize = setInterval(() => {
                if (this.container.clientWidth > 0) {
                    clearInterval(checkSize);
                    this.init();
                }
            }, 100);
            return;
        }

        this.init();
    }

    init() {
        console.log('Initializing Premium Robot Showcase...');
        
        // Renderer Setup
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.container.appendChild(this.renderer.domElement);

        // Camera Setup
        this.camera = new THREE.PerspectiveCamera(40, this.container.clientWidth / this.container.clientHeight, 0.1, 1000);
        this.camera.position.set(6, 4, 10);

        // Controls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 1.7;
        this.controls.minDistance = 5;
        this.controls.maxDistance = 20;

        // Environment Map for Reflections
        this.setupEnvironment();

        // Lighting
        this.setupLighting();

        // Robot Group
        this.robot = new THREE.Group();
        this.scene.add(this.robot);

        // Build Robot
        this.createChassis();
        this.createWheels();
        this.createElectronics();
        this.createSensors();
        this.createWires();
        this.createEffects();

        // Floor/Grid
        this.createFloor();

        // Interaction
        this.mouse = new THREE.Vector2();
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('resize', () => this.onResize());

        this.animate();
    }

    setupEnvironment() {
        // Create a fake environment map using a canvas for reflections
        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmremGenerator.fromScene(new THREE.Scene()).texture;
    }

    setupLighting() {
        // Ambient base
        const ambient = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambient);

        // Key Light (Warm)
        const keyLight = new THREE.SpotLight(0xffffff, 2);
        keyLight.position.set(5, 10, 5);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        this.scene.add(keyLight);

        // Fill Light (Cool Blue)
        const fillLight = new THREE.PointLight(0x3b82f6, 1.5);
        fillLight.position.set(-5, 5, 2);
        this.scene.add(fillLight);

        // Rim Light (Cyan/Green)
        const rimLight = new THREE.SpotLight(0x00ffcc, 3);
        rimLight.position.set(0, 5, -10);
        this.scene.add(rimLight);
    }

    createChassis() {
        // Realistic Wood Chassis (MeshPhysicalMaterial for better depth)
        const geometry = new THREE.BoxGeometry(4, 0.25, 6, 2, 1, 2);
        const material = new THREE.MeshPhysicalMaterial({
            color: 0xc4a484,
            roughness: 0.6,
            metalness: 0.05,
            reflectivity: 0.5,
            clearcoat: 0.3,
            clearcoatRoughness: 0.2
        });
        const chassis = new THREE.Mesh(geometry, material);
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        this.robot.add(chassis);

        // Mechanical Mounts
        const mountGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16);
        const mountMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.2 });
        
        [[-1.8, 0.15, -2.8], [1.8, 0.15, -2.8], [-1.8, 0.15, 2.8], [1.8, 0.15, 2.8]].forEach(pos => {
            const mount = new THREE.Mesh(mountGeo, mountMat);
            mount.position.set(...pos);
            this.robot.add(mount);
            
            // Screw head
            const screwGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.02, 8);
            const screw = new THREE.Mesh(screwGeo, new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 1 }));
            screw.position.y = 0.06;
            mount.add(screw);
        });

        // Under-chassis L298N
        const driverBaseGeo = new THREE.BoxGeometry(1.6, 0.4, 1.6);
        const driverBase = new THREE.Mesh(driverBaseGeo, new THREE.MeshStandardMaterial({ color: 0xcc0000 }));
        driverBase.position.set(0, -0.3, 0);
        this.robot.add(driverBase);

        // Heatsink on driver
        const sinkGeo = new THREE.BoxGeometry(1.2, 0.3, 0.2);
        const sinkMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 1 });
        for(let i=0; i<4; i++) {
            const sink = new THREE.Mesh(sinkGeo, sinkMat);
            sink.position.set(0, 0.2, -0.4 + i*0.25);
            driverBase.add(sink);
        }
    }

    createWheels() {
        // High-Detail Wheels
        const wheelGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.6, 64);
        const tireMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x151515,
            roughness: 0.85,
            metalness: 0.1,
            clearcoat: 0.1
        });
        const rimMat = new THREE.MeshStandardMaterial({ color: 0xdddd00, metalness: 0.6, roughness: 0.3 });

        const createWheel = (x, z) => {
            const group = new THREE.Group();
            
            // Tire
            const tire = new THREE.Mesh(wheelGeo, tireMat);
            tire.rotation.z = Math.PI / 2;
            group.add(tire);
            
            // Rim
            const rimGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.62, 32);
            const rim = new THREE.Mesh(rimGeo, rimMat);
            rim.rotation.z = Math.PI / 2;
            group.add(rim);

            // Hub
            const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.7, 16);
            const hub = new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 }));
            hub.rotation.z = Math.PI / 2;
            group.add(hub);

            group.position.set(x, 0, z);
            this.robot.add(group);
            return group;
        };

        this.wheelL = createWheel(-2.3, 1.5);
        this.wheelR = createWheel(2.3, 1.5);

        // Caster Wheel
        const casterGroup = new THREE.Group();
        const casterSupportGeo = new THREE.BoxGeometry(0.6, 0.4, 0.6);
        const casterSupport = new THREE.Mesh(casterSupportGeo, new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 1 }));
        casterGroup.add(casterSupport);

        const casterWheelGeo = new THREE.SphereGeometry(0.4, 24, 24);
        const casterWheel = new THREE.Mesh(casterWheelGeo, tireMat);
        casterWheel.position.y = -0.4;
        casterGroup.add(casterWheel);

        casterGroup.position.set(0, -0.2, -2.5);
        this.robot.add(casterGroup);
    }

    createElectronics() {
        // Breadboard with detail
        const bbGeo = new THREE.BoxGeometry(2.5, 0.25, 4.5);
        const bbMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3 });
        const breadboard = new THREE.Mesh(bbGeo, bbMat);
        breadboard.position.set(0, 0.25, -0.5);
        breadboard.receiveShadow = true;
        this.robot.add(breadboard);

        // ESP32 NodeMCU (Premium Look)
        const pcbGeo = new THREE.BoxGeometry(1.2, 0.08, 2.8);
        const pcbMat = new THREE.MeshStandardMaterial({ color: 0x112211, roughness: 0.5 });
        const esp = new THREE.Mesh(pcbGeo, pcbMat);
        esp.position.set(0, 0.45, 1.5);
        this.robot.add(esp);

        // Silver Shield
        const shieldGeo = new THREE.BoxGeometry(0.7, 0.1, 1);
        const shieldMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb, metalness: 1, roughness: 0.1 });
        const shield = new THREE.Mesh(shieldGeo, shieldMat);
        shield.position.set(0, 0.08, -0.2);
        esp.add(shield);

        // Blinking LED
        const ledGeo = new THREE.SphereGeometry(0.04, 12, 12);
        const ledMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        this.blinkLed = new THREE.Mesh(ledGeo, ledMat);
        this.blinkLed.position.set(0.4, 0.08, 1);
        esp.add(this.blinkLed);
        
        this.ledLight = new THREE.PointLight(0x00ffff, 0, 1);
        this.blinkLed.add(this.ledLight);

        // LCD 16x2
        const lcdGroup = new THREE.Group();
        const lcdFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x003300 }));
        lcdGroup.add(lcdFrame);

        const screenMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x00ff00, 
            emissive: 0x00ff00, 
            emissiveIntensity: 0.5,
            roughness: 0.1,
            metalness: 0.5
        });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.8), screenMat);
        screen.position.z = 0.11;
        lcdFrame.add(screen);

        lcdGroup.position.set(0, 1, 2.8);
        lcdGroup.rotation.x = -Math.PI / 10;
        this.robot.add(lcdGroup);

        // Buzzer (At the back, left of LCD)
        const buzzerGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.4, 32);
        const buzzerMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.5 });
        const buzzer = new THREE.Mesh(buzzerGeo, buzzerMat);
        buzzer.position.set(-1.8, 0.4, 2.5);
        this.robot.add(buzzer);
        
        // Small hole on buzzer
        const holeGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16);
        const hole = new THREE.Mesh(holeGeo, new THREE.MeshBasicMaterial({ color: 0x000000 }));
        hole.position.y = 0.2;
        buzzer.add(hole);

        // Battery Pack (Dual 18650 Li-ion - Purple)
        const batteryPackGroup = new THREE.Group();
        const cellGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 32);
        const cellMat = new THREE.MeshPhysicalMaterial({ color: 0x8800ff, metalness: 0.2, roughness: 0.3 });
        
        const cell1 = new THREE.Mesh(cellGeo, cellMat);
        cell1.rotation.z = Math.PI / 2;
        cell1.position.z = -0.35;
        batteryPackGroup.add(cell1);

        const cell2 = new THREE.Mesh(cellGeo, cellMat);
        cell2.rotation.z = Math.PI / 2;
        cell2.position.z = 0.35;
        batteryPackGroup.add(cell2);

        // Battery Case
        const caseGeo = new THREE.BoxGeometry(1.4, 0.65, 1.5);
        const caseMat = new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.4 });
        const bCase = new THREE.Mesh(caseGeo, caseMat);
        batteryPackGroup.add(bCase);

        batteryPackGroup.position.set(0, 0.3, 0.6);
        this.robot.add(batteryPackGroup);
    }

    createSensors() {
        // 1. Ultrasonic HC-SR04 (CENTER FRONT)
        const sonicGroup = new THREE.Group();
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.08), new THREE.MeshStandardMaterial({ color: 0x004488 }));
        sonicGroup.add(pcb);

        const tubeGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.4, 32);
        const tubeMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8 });
        
        const tubeL = new THREE.Mesh(tubeGeo, tubeMat);
        tubeL.rotation.x = Math.PI / 2;
        tubeL.position.set(-0.4, 0, -0.2);
        sonicGroup.add(tubeL);

        const tubeR = new THREE.Mesh(tubeGeo, tubeMat);
        tubeR.rotation.x = Math.PI / 2;
        tubeR.position.set(0.4, 0, -0.2);
        sonicGroup.add(tubeR);

        sonicGroup.position.set(0, 0.5, -2.8);
        this.robot.add(sonicGroup);

        // 2. Sound Sensor (LEFT FRONT)
        const soundGroup = new THREE.Group();
        const soundPcb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.08), new THREE.MeshStandardMaterial({ color: 0x004488 }));
        soundGroup.add(soundPcb);
        
        // Microphone component
        const micGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 16);
        const mic = new THREE.Mesh(micGeo, new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 }));
        mic.rotation.x = Math.PI / 2;
        mic.position.set(0, -0.2, -0.1);
        soundGroup.add(mic);

        soundGroup.position.set(-1.2, 0.5, -2.8);
        this.robot.add(soundGroup);

        // 3. PIR Sensor (RIGHT FRONT)
        const pirGroup = new THREE.Group();
        const pirPcb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.08), new THREE.MeshStandardMaterial({ color: 0x006600 }));
        pirGroup.add(pirPcb);

        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 32, 0, Math.PI*2, 0, Math.PI/2), new THREE.MeshPhysicalMaterial({ 
            color: 0xffffff, roughness: 0.2, transmission: 0.5, thickness: 0.1 
        }));
        dome.rotation.x = -Math.PI / 2;
        dome.position.z = -0.3;
        pirGroup.add(dome);

        pirGroup.position.set(1.2, 0.5, -2.8);
        this.robot.add(pirGroup);
    }

    createWires() {
        const colors = [0xff4444, 0x44ff44, 0x4444ff, 0xffff44, 0xff44ff];
        this.wires = [];

        for (let i = 0; i < 10; i++) {
            const start = new THREE.Vector3((Math.random()-0.5)*1.5, 0.4, -1 + Math.random()*2);
            const end = new THREE.Vector3((Math.random()-0.5)*0.8, 0.6, 1.2 + Math.random()*0.5);
            const mid = start.clone().lerp(end, 0.5);
            mid.y += 0.8 + Math.random()*0.5;

            const curve = new THREE.CatmullRomCurve3([start, mid, end]);
            const geometry = new THREE.TubeGeometry(curve, 32, 0.025, 8, false);
            const material = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.3 });
            const wire = new THREE.Mesh(geometry, material);
            this.robot.add(wire);
            this.wires.push({ mesh: wire, phase: Math.random() * Math.PI * 2 });
        }
    }

    createEffects() {
        // Holographic Rings
        this.rings = [];
        const ringGeo = new THREE.RingGeometry(0.2, 0.25, 64);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });

        for (let i = 0; i < 3; i++) {
            const ring = new THREE.Mesh(ringGeo, ringMat.clone());
            ring.rotation.x = Math.PI / 2;
            ring.position.set(0, 0.5, -3);
            this.robot.add(ring);
            this.rings.push({ mesh: ring, delay: i * 0.4 });
        }
    }

    createFloor() {
        // Reflective dark floor
        const floorGeo = new THREE.PlaneGeometry(100, 100);
        const floorMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x020406,
            roughness: 0.1,
            metalness: 0.8,
            reflectivity: 1,
            clearcoat: 1
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -2;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // Subtle grid
        const grid = new THREE.GridHelper(40, 40, 0x112233, 0x0a1118);
        grid.position.y = -1.99;
        this.scene.add(grid);
    }

    onMouseMove(e) {
        const rect = this.container.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    onResize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const time = performance.now() * 0.001;

        // Antigravity Motion
        this.robot.position.y = Math.sin(time * 1.2) * 0.15;
        this.robot.rotation.z = Math.sin(time * 0.7) * 0.03;
        
        // Mouse interaction
        this.robot.rotation.y += (this.mouse.x * 0.3 - this.robot.rotation.y) * 0.05;
        this.robot.rotation.x += (-this.mouse.y * 0.2 - this.robot.rotation.x) * 0.05;

        // Wheel movement
        if(this.wheelL) this.wheelL.rotation.x += 0.015;
        if(this.wheelR) this.wheelR.rotation.x += 0.015;

        // Pulse Effects
        this.rings.forEach(r => {
            const t = (time + r.delay) % 1.2;
            const s = t * 12;
            r.mesh.scale.set(s, s, 1);
            r.mesh.material.opacity = (1 - (t / 1.2)) * 0.6;
            r.mesh.position.z = -3 - t * 3;
        });

        // LED Blink
        if(this.blinkLed) {
            const blink = Math.sin(time * 12) > 0;
            this.blinkLed.material.color.setHex(blink ? 0x00ffff : 0x004444);
            this.ledLight.intensity = blink ? 1.5 : 0;
        }

        // Wire dynamics
        this.wires.forEach(w => {
            w.mesh.scale.y = 1 + Math.sin(time * 2.5 + w.phase) * 0.03;
        });

        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new RobotShowcase('robot-3d-container');
});
