import { useColorScheme } from 'react-native';

const light = {
  background: '#F3F4F1',
  card: '#FFFFFF',
  field: '#ECEEE9',
  text: '#14181A',
  quiet: '#5A6266',
  line: '#D5D9D3',
  accent: '#BF3D12',
  onAccent: '#FFFFFF',
  record: '#8A5A00',
  danger: '#B3261E',
  parts: ['#14181A', '#7C8784', '#BF3D12'],
};

const dark: typeof light = {
  background: '#101314',
  card: '#1A1F21',
  field: '#262C2F',
  text: '#F1F3F0',
  quiet: '#A3ACAE',
  line: '#343B3E',
  accent: '#FF8257',
  onAccent: '#1D0B04',
  record: '#F2C14E',
  danger: '#FF9A92',
  parts: ['#F1F3F0', '#7F8A8C', '#FF8257'],
};

export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}
