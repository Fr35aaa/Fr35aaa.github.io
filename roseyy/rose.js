const rose = document.getElementById('rose');
const play = document.getElementById('play');
rose.muted = true;
async function start() {
  try {
    await rose.play();
    play.hidden = true;
  } catch {
    play.hidden = false;
  }
}
play.addEventListener('click', start);
rose.addEventListener('playing', () => { play.hidden = true; });
start();