/* Neural Style — optional ONNX style pack (shared by MIRA and Neural Style Studio). */

const MODEL_BASE = 'https://media.githubusercontent.com/media/onnx/models/main/validated/vision/style_transfer/fast_neural_style/model/';

export const NEURAL_STYLES = [
  { id: 'candy', name: 'Candy', model: MODEL_BASE + 'candy-9.onnx', hue: 330, emoji: '🍬' },
  { id: 'mosaic', name: 'Mosaic', model: MODEL_BASE + 'mosaic-9.onnx', hue: 168, emoji: '🧩' },
  { id: 'rain-princess', name: 'Rain Princess', model: MODEL_BASE + 'rain-princess-9.onnx', hue: 210, emoji: '🌧️' },
  { id: 'udnie', name: 'Udnie', model: MODEL_BASE + 'udnie-9.onnx', hue: 48, emoji: '🌻' },
  { id: 'pointilism', name: 'Pointillism', model: MODEL_BASE + 'pointilism-9.onnx', hue: 96, emoji: '🔵' }
];

export function findNeuralStyle(id) {
  return NEURAL_STYLES.find((style) => style.id === id) || NEURAL_STYLES[0];
}
