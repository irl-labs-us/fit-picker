import { reviewWear } from './diary.mjs';
import { selectLooks } from './select.mjs';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function closetLink(label) {
  const link = element('a', label);
  link.href = '/closet';
  return link;
}

function outfitCard(look, index, inventory) {
  const card = element('article', '', index ? 'alt' : 'box');
  card.append(element('h3', look.pieces.map(piece => piece.name).join(' + ')));
  const images = element('ul', '', 'pieces');
  for (const piece of look.pieces.filter(piece => piece.has_image)) {
    const item = element('li');
    const image = element('img');
    image.src = '/closet/image/item/' + encodeURIComponent(piece.id);
    image.alt = piece.name;
    item.append(image);
    images.append(item);
  }
  if (images.childElementCount) card.append(images);
  card.append(element('p', look.reason));
  const review = element('button', 'Review what I wore', 'primary');
  review.type = 'button';
  review.onclick = () => reviewWear(look.pieces, inventory);
  card.append(review);
  return card;
}

let currentRequest;
export async function renderLooks(plan, weatherAdvice) {
  currentRequest?.abort();
  const controller = new AbortController();
  currentRequest = controller;
  const host = document.getElementById('looks');
  host.replaceChildren(element('p', 'Checking your saved closet…'));
  try {
    const response = await fetch('/closet/outfits/items', {
      cache: 'no-store',
      signal: controller.signal
    });
    if (response.status === 401) {
      const login = element('a', 'Sign in again');
      login.href = '/login?next=outfits';
      host.replaceChildren(element('p', 'Your session has ended.'), login);
      return;
    }
    if (!response.ok) throw new Error('Closet unavailable');
    const items = await response.json();
    if (controller.signal.aborted) return;
    const { looks, shortage } = selectLooks(items, plan, weatherAdvice);
    host.replaceChildren();
    looks.forEach((look, index) => {
      if (index === 0) host.append(element('h2', 'Your primary fit'));
      if (index === 1) host.append(element('h2', looks.length === 3 ? 'Two alternatives' : 'One alternative'));
      host.append(outfitCard(look, index, items));
    });
    if (shortage) host.append(element('p', shortage), closetLink('Review my closet'));
  } catch (error) {
    if (controller.signal.aborted) return;
    const retry = element('button', 'Try again', 'link');
    retry.type = 'button';
    retry.onclick = () => renderLooks(plan, weatherAdvice);
    host.replaceChildren(element('p', 'Your closet couldn’t be loaded.'), retry);
  }
}
