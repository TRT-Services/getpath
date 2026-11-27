import {registerLibraryOffline} from './library-offline.js';
import {mountCodeEditors} from './library-editor.js';
import {mountReadingPreferences} from './library-reader-preferences.js';
import {mountTheme} from './theme.js';
import {mountTorch} from './torch.js';
import {mountLibrarySearch} from './library-search.js';
import {mountBookshelf,mountBookReader} from './library-books.js';
import {mountGoogleAIPopup} from './google-ai-popup.js';
const googleAI=mountGoogleAIPopup({onToast(message){
 let status=document.querySelector('#resource-status');
 if(!status){status=document.createElement('p');status.id='resource-status';status.setAttribute('role','status');(document.querySelector('.public-main')||document.body).prepend(status);}
 status.textContent=message;
}});

mountReadingPreferences(); mountTheme(); mountTorch(); mountLibrarySearch({openAI:googleAI.open});void registerLibraryOffline(); void mountBookshelf(); void mountBookReader();
mountCodeEditors();document.addEventListener('library-chapter-loaded',()=>mountCodeEditors());
