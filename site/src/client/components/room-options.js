import { ROOMS } from '../../shared/rooms.js';
import { icon } from './icons.js';

export function mountRoomOptions(container, onSelect) {
  const options = ROOMS.map((room, index) => {
    const button = document.createElement('button');
    button.className = 'room-option';
    button.innerHTML = `<span data-icon>${icon(['cloud-rain', 'leaf', 'lamp', 'spark'][index])}</span><div><strong>${room.name}</strong><small>${room.tag}</small><span class="room-count">正在查看</span></div>`;
    button.addEventListener('click', () => onSelect(room.id));
    container.append(button);
    return { button, room };
  });
  return (selected, states, busy) => options.forEach(({ button, room }) => {
    const online = states.find((state) => state.id === room.id)?.online;
    button.setAttribute('aria-pressed', String(room.id === selected));
    button.querySelector('.room-count').textContent = online === undefined ? '正在查看' : `${online} 人在馆`;
    button.disabled = busy;
  });
}
