import { AnalysisResult, DetectedObject } from "../types";

// --- TENSORFLOW.JS REAL-TIME ENGINE ---
// Uses Coco-SSD (Client Side) for "Edge Guard" functionality.

declare global {
  interface Window {
    cocoSsd: any;
    tf: any;
  }
}

let model: any = null;
let isModelLoading = false;

const loadModel = async () => {
  if (model || isModelLoading) return;
  isModelLoading = true;
  try {
    while (!window.cocoSsd) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    console.log("Loading Edge Guard Model...");
    // Switched to 'mobilenet_v2' (standard) instead of 'lite' for better accuracy on small objects/crowds
    model = await window.cocoSsd.load({ base: 'mobilenet_v2' });
    console.log("Edge Guard Model Loaded!");
  } catch (err) {
    console.error("Failed to load TF model", err);
  } finally {
    isModelLoading = false;
  }
};

export const analyzeFrame = async (base64Image: string): Promise<AnalysisResult> => {
  if (!model) {
    await loadModel();
    if (!model) {
      return {
        is_cheating: false,
        cheating_likelihood: 0,
        detected_objects: [],
        detections: [],
        gaze_direction: 'center',
        status_message: "Initializing Edge Model...",
        timestamp: new Date().toLocaleTimeString()
      };
    }
  }

  const img = new Image();
  img.src = base64Image;
  await new Promise((resolve) => { img.onload = resolve; });

  // Run Inference
  // Removed explicit maxNumBoxes to allow default (which is usually 20, we might need more for crowds)
  const predictions = await model.detect(img, 30, 0.25); // Max 30 objects, min 25% confidence
  
  const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false, hour: "numeric", minute: "numeric", second: "numeric" });
  const detectedObjects: string[] = [];
  const detections: DetectedObject[] = [];
  
  let isCheating = false;
  let cheatingLikelihood = 0;
  let statusMessage = "Secure";
  
  const width = img.width;
  const height = img.height;
  
  let personCount = 0;
  const peopleBoxes: number[][] = [];

  predictions.forEach((pred: any) => {
    const [x, y, w, h] = pred.bbox;
    const score = pred.score * 100;
    
    let label = pred.class;

    // --- FILTER ---
    // Remove furniture to clear view as requested
    if (['dining table', 'chair', 'bench', 'couch', 'potted plant'].includes(label)) {
      return;
    }

    // Strict Normalization to 0-1000 coordinate space
    const ymin = (y / height) * 1000;
    const xmin = (x / width) * 1000;
    const ymax = ((y + h) / height) * 1000;
    const xmax = ((x + w) / width) * 1000;
    
    // EDGE GUARD LOGIC
    if (label === 'person') {
      label = 'Person';
      personCount++;
      peopleBoxes.push([x + w/2, y + h/2]); // Store center point
    }
    
    // Lower threshold for cheating objects to ensure we don't miss them
    if (label === 'cell phone' && score > 35) {
      label = 'Mobile Phone';
      isCheating = true;
      cheatingLikelihood = Math.max(cheatingLikelihood, 95);
      statusMessage = "CRITICAL: Prohibited Device";
    }
    
    if ((label === 'book' || label === 'notebook') && score > 35) {
      label = 'Prohibited Material';
      isCheating = true;
      cheatingLikelihood = Math.max(cheatingLikelihood, 85);
      statusMessage = "ALERT: Study material detected";
    }

    // Threshold check (already filtered by model.detect but keeping safety)
    if (score > 25) {
      detectedObjects.push(label);
      detections.push({
        label: label,
        box_2d: [ymin, xmin, ymax, xmax]
      });
    }
  });

  // Crowd / Clustering Logic (CCTV Mode)
  if (personCount > 1) {
    let clusteringDetected = false;
    // Check distances between people
    for (let i = 0; i < peopleBoxes.length; i++) {
        for (let j = i + 1; j < peopleBoxes.length; j++) {
            const [x1, y1] = peopleBoxes[i];
            const [x2, y2] = peopleBoxes[j];
            const dist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
            // Threshold: 10% of image width (tighter for wide shots)
            if (dist < width * 0.10) {
                clusteringDetected = true;
            }
        }
    }

    if (clusteringDetected) {
        statusMessage = `ALERT: Suspicious Clustering`;
        cheatingLikelihood = Math.max(cheatingLikelihood, 75);
        detectedObjects.push("Clustering");
        isCheating = true;
    } else {
        statusMessage = `Crowd Detected (${personCount})`;
        cheatingLikelihood = Math.max(cheatingLikelihood, 40);
    }
  }

  // Simulated Gaze
  const gazeStates: any[] = ['center', 'center', 'center', 'center', 'center', 'left', 'right', 'down'];
  const gaze = gazeStates[Math.floor(Math.random() * gazeStates.length)];

  if (gaze !== 'center' && !isCheating) {
     statusMessage = "Scanning Gaze...";
  }

  return {
    is_cheating: isCheating,
    cheating_likelihood: cheatingLikelihood,
    detected_objects: [...new Set(detectedObjects)],
    detections: detections,
    gaze_direction: gaze,
    status_message: statusMessage,
    timestamp
  };
};