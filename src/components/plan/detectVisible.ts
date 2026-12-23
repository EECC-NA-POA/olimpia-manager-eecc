import { type CollisionDetection, pointerWithin } from '@dnd-kit/core';

/** Só recebe quem se vê: o menu de baixo fica por cima do desenho, e soltar nele não pode trocar com quem está atrás */
export const detectVisible: CollisionDetection = args => {
  const { pointerCoordinates: point } = args;
  const top = point && document.elementFromPoint(point.x, point.y);
  return pointerWithin(args).filter(({ data }) => data!.droppableContainer.node.current.contains(top));
};

/** A tela só anda com a peça na beirada. Mais para dentro, a raia que a pessoa mirou fugia do dedo na hora de soltar. */
export const EDGE_SCROLL = { threshold: { x: 0.2, y: 0.1 } };
