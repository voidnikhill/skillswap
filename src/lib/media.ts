import type { Category } from './engine';

export interface MediaAsset {
  src: string;
  alt: string;
  fallbackGradient: string;
  label: string;
}

export const HERO_PEER_MEDIA: MediaAsset = {
  src: '/src/assets/images/hero_peer_learning_1797241282166.jpg',
  alt: 'Two university students collaborating over a laptop and notebooks at a sunlit campus table',
  fallbackGradient: 'from-slate-800 via-blue-900 to-slate-900',
  label: 'Peer Mentoring Studio',
};

export const CATEGORY_MEDIA: Record<Category, MediaAsset> = {
  Programming: {
    src: '/src/assets/images/cat_programming_1797241281641.jpg',
    alt: 'Laptop displaying code beside a notebook and ceramic mug on an oak desk',
    fallbackGradient: 'from-slate-800 via-slate-700 to-blue-900',
    label: 'Programming',
  },
  Design: {
    src: '/src/assets/images/cat_design_1797241287000.jpg',
    alt: 'UI layout wireframes, tablet interface grids, stylus, and color swatches on a studio desk',
    fallbackGradient: 'from-stone-700 via-slate-700 to-indigo-900',
    label: 'Design',
  },
  Academics: {
    src: '/src/assets/images/cat_academics_1797241282258.jpg',
    alt: 'Open notebooks, textbooks, and fountain pen on a sunlit university library table',
    fallbackGradient: 'from-amber-900 via-stone-800 to-slate-900',
    label: 'Academics',
  },
  Languages: {
    src: '/src/assets/images/cat_academics_1797241282258.jpg',
    alt: 'Study notebooks and books on a sunlit campus library desk for language practice',
    fallbackGradient: 'from-sky-900 via-slate-800 to-slate-900',
    label: 'Languages',
  },
  Music: {
    src: '/src/assets/images/cat_music_1797241288058.jpg',
    alt: 'Acoustic guitar with printed sheet music and brass metronome on a warm wooden studio table',
    fallbackGradient: 'from-amber-950 via-stone-800 to-neutral-900',
    label: 'Music',
  },
  Fitness: {
    src: '/src/assets/images/cat_fitness_1797241285732.jpg',
    alt: 'Rolled exercise mat, cork blocks, and water bottle on a sunlit hardwood studio floor',
    fallbackGradient: 'from-teal-900 via-slate-800 to-slate-900',
    label: 'Fitness',
  },
};
