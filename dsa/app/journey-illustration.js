/** The same connected learning path in both themes; colors come from CSS. */
export function journeyIllustration(){
 return `<svg class="journey-illustration" viewBox="0 0 380 360" fill="none" aria-hidden="true">
  <circle class="journey-orbit" cx="190" cy="180" r="155"/>
  <circle class="journey-orbit" cx="190" cy="180" r="112"/>
  <path class="journey-connector" d="M80 75H260Q312 75 312 126Q312 175 260 175H120Q65 175 65 230Q65 285 120 285H280"/>
  <rect class="journey-node" x="24" y="39" width="244" height="72" rx="17"/>
  <circle class="journey-badge" cx="59" cy="75" r="17"/>
  <path class="journey-symbol" d="m52 75 5 5 10-11"/>
  <text class="journey-node-title" x="90" y="70">Learn the foundations</text>
  <text class="journey-node-caption" x="90" y="91">One connected syllabus</text>
  <rect class="journey-node" x="108" y="139" width="248" height="72" rx="17"/>
  <circle class="journey-badge" cx="143" cy="175" r="17"/>
  <path class="journey-symbol" d="m138 170-5 5 5 5m10-10 5 5-5 5"/>
  <text class="journey-node-title" x="175" y="170">Put it into practice</text>
  <text class="journey-node-caption" x="175" y="191">Problems, projects, interviews</text>
  <rect class="journey-node journey-destination" x="78" y="249" width="238" height="72" rx="17"/>
  <circle class="journey-badge" cx="113" cy="285" r="17"/>
  <path class="journey-symbol" d="m108 289 10-10m-8 0h8v8"/>
  <text class="journey-node-title" x="145" y="280">Move forward</text>
  <text class="journey-node-caption" x="145" y="301">Every step stays with you</text>
 </svg>`;
}
