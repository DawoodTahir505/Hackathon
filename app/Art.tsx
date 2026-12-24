// Decorative Karachi streetscape for the journey form.
export default function Art() {
  return (
    <svg className="karachiArt" viewBox="0 0 252 148" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="busPaint" x1="0" x2="0.15" y1="0" y2="1">
          <stop stopColor="#17b487" />
          <stop offset="1" stopColor="#00845f" />
        </linearGradient>
        <linearGradient id="glass" x1="0" x2=".7" y1="0" y2="1">
          <stop stopColor="#345e6f" />
          <stop offset="1" stopColor="#15354a" />
        </linearGradient>
      </defs>
      <circle cx="170" cy="60" r="46" fill="#ffdc83" />
      <path
        d="M13 119V87H25V69H38V88H42V60H58V70H68V46H79V84H93V59H112V90H151V76H175V49H186V34H199V25H204V56H210V63H223V80H236V119Z"
        fill="#e0f2ef"
      />
      <g stroke="#c1e1da" strokeWidth="2.5">
        <path d="M47 65V94 M53 65V94 M190 40V72M195 40V72M217 70V90 M74 52V75" />
      </g>
      <g stroke="#8dbdb4" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M112 55C112 19 164 19 164 55Z" fill="#fbfffe" />
        <path d="M138 27V21 M143 29Q161 35 157 57H166Q166 36 143 29" fill="#dcefe9" />
        <path d="M101 107 108 54 158 54 168 107Z" fill="#f8fffe" />
        <path d="M158 54 171 59 182 107H165Z" fill="#c1dfd7" />
        <path
          d="M119 98V80Q119 70 133 63Q146 70 146 80V99ZM169 92L166 71Q170 68 172 80L175 94"
          fill="#b3d7d2"
        />
      </g>
      <path
        d="M102 32q5 -1 7 3q2 -5 6 -6M82 18q6 -2 9 3q1 -6 8 -7"
        stroke="#659992"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M217 115Q219 81 204 64" stroke="#347965" strokeWidth="4.3" />
      <path
        d="M205 65Q195 36 175 51Q192 50 203 66Q178 53 173 74Q190 61 203 67Q181 71 191 92Q190 76 206 67Q217 74 223 82Q225 69 208 65Q223 56 238 65Q229 47 208 62Q210 45 226 43Q207 39 205 65"
        fill="#30866d"
      />
      <path
        d="M21 122Q21 107 41 107Q45 91 59 103H183C185 88 203 88 209 102Q223 94 228 108Q240 108 244 122Z"
        fill="#91c8b4"
      />
      <path d="M9 123H245M33 130H57M145 130H223" stroke="#9ac4b8" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="110" cy="129" rx="90" ry="5" fill="#2c695d" opacity=".15" />
      <g strokeLinejoin="round">
        <path
          d="M43 117V86Q43 76 51 75L127 60L171 65Q183 67 184 76L188 115L134 124L48 123Z"
          fill="#133446"
        />
        <path d="M44 112V86Q44 76 52 75L126 60L135 67L132 120L48 118Z" fill="#029672" />
        <path d="M45 96L131 89L133 103L45 109Z" fill="#f7fffa" />
        <path d="M45 108L133 99V104L45 112Z" fill="#ffc240" />
        <path d="M50 80L128 67L128 92L50 99Z" fill="url(#glass)" />
        <path d="M64 77V99M79 74V97M96 71V95M111 68V94" stroke="#199678" strokeWidth="3.2" />
        <path d="M103 72V117H122V69Z" fill="#153745" />
        <path d="M112 71V116" stroke="#507282" strokeWidth="1.6" />
        <path
          d="M129 103L126 75Q125 61 137 61L173 65Q183 66 184 76L187 101L188 117Q188 123 181 123L136 124Q129 124 129 117Z"
          fill="url(#busPaint)"
        />
        <path
          d="M134 75Q133 67 140 68L173 71Q179 71 180 78L182 98Q182 102 178 102H139Q135 102 135 98Z"
          fill="url(#glass)"
        />
        <path d="M137 76L179 79 M158 78L159 101" stroke="#132f43" strokeWidth="2" />
        <path d="M150 79L138 95V89L145 79ZM174 81L161 100H166L179 81Z" fill="#93b9c4" opacity=".29" />
        <path d="M150 73L164 74" stroke="#ffcc56" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M130 103Q160 111 187 103V115L131 116Z" fill="#fff" />
        <path d="M131 114L187 113V117L131 118Z" fill="#ffbf40" />
        <path d="M135 109H145L147 113H138ZM181 108H173L171 112H179Z" fill="#183b48" />
        <path
          d="M122 78L129 80V89M182 82L192 83V90"
          stroke="#233f50"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M154 120H168" stroke="#fff8c9" strokeWidth="2.6" />
        <path
          d="M134 123V126Q134 130 139 130H145V123M182 122V127Q182 130 176 130H172V122"
          fill="#143744"
        />
        {[61, 97].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={x === 61 ? 118 : 121} rx="7" ry="10" fill="#132d3c" />
            <ellipse cx={x - 1} cy={x === 61 ? 118 : 121} rx="3" ry="5" fill="#bbd4d6" />
          </g>
        ))}
      </g>
    </svg>
  )
}
