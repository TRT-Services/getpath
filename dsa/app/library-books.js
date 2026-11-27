import {mountPersonalShelf} from './library-personal.js';
import {mountReadingBook} from './library-reader.js';
import { getBookProgress } from './library-state.js';
let bookData;
async function loadBooks() {
  bookData ||= fetch('/learn/books.json').then(async response => {
    if (!response.ok) throw new Error('Books could not load. Please retry.');
    const data = await response.json();
    if (!Array.isArray(data.books)) throw new Error('The book catalogue is unavailable.');
    return data.books;
  }).catch(error => { bookData = null; throw error; });
  return bookData;
}
const readerURL = id => '/learn/read/?book=' + encodeURIComponent(id);

export async function mountBookshelf() {
  const shelf = document.querySelector('#library-bookshelf');
  if (!shelf) return;
  try {
    const books = await loadBooks();
    function update() {
      for (const book of books) {
        const card = shelf.querySelector('[data-book="' + book.id + '"]');
        if (!card) continue;
        const progress = getBookProgress(book.id), started = !!progress.updatedAt;
        const label = card.querySelector('[data-book-progress]');
        label.textContent = progress.completed ? 'Finished · Back on your shelf' : started ? 'Bookmark: chapter ' + (Math.min(progress.chapter, book.chapters.length - 1) + 1) + ' of ' + book.chapters.length : book.chapters.length + ' chapters';
        card.dataset.readingState = progress.completed ? 'finished' : started ? 'reading' : 'new';
        card.querySelector('[data-book-open]').textContent = progress.completed ? 'Read again' : started ? 'Continue reading' : 'Pick up this book';
      }
      const returned = new URLSearchParams(location.search).get('finished');
      const index = books.findIndex(book => book.id === returned);
      const next = books.slice(index + 1).find(book => !getBookProgress(book.id).completed);
      const recommendation = document.querySelector('#library-next-book');
      if (recommendation && index >= 0 && getBookProgress(returned).completed) {
        recommendation.replaceChildren();
        const text = document.createElement('p'); text.textContent = books[index].title + ' is back on your finished shelf.';
        recommendation.append(text);
        if (next) {
          const link = document.createElement('a'); link.className = 'public-cta'; link.href = readerURL(next.id); link.textContent = 'Pick up next: ' + next.title; recommendation.append(link);
        }
        recommendation.hidden = false;
      }
    }
    update();mountPersonalShelf(books);
    window.addEventListener('storage', update);
    window.addEventListener('pageshow', update);
    window.addEventListener('library-reading-change', update);
    const filter = document.querySelector('#library-shelf-filter');
    filter?.addEventListener('change', () => {
      for (const card of shelf.querySelectorAll('[data-book]')) card.hidden = filter.value !== 'all' && card.dataset.readingState !== filter.value;
      for (const section of shelf.querySelectorAll('.book-shelf')) section.hidden = !section.querySelector('[data-book]:not([hidden])');
    });
  } catch (error) {
    const status = document.querySelector('#library-shelf-status'); if (status) status.textContent = error.message;
  }
}

export async function mountBookReader(){ return mountReadingBook(loadBooks); }
