// The two suite diagrams: the overview map (products page) and the build-and-run grid (home). Inline SVG and a table, styled in style.css.
export function diagrams(icons, pi) {
  const node = (x, y, w, slug, name, lines) => `<g class="n ${slug}"><rect class="box" x="${x}" y="${y}" width="${w}" height="126" rx="12"/><rect class="tile" x="${x + 18}" y="${y + 18}" width="36" height="36" rx="10"/><g class="glyph" transform="translate(${x + 25},${y + 25}) scale(.92)">${icons[slug]}</g><text class="nm" x="${x + 66}" y="${y + 42}">${name}</text>${lines.map((l, i) => `<text class="ln" x="${x + 18}" y="${y + 82 + i * 22}">${l}</text>`).join('')}</g>`;
  const label = (x, y, lines, anchor = 'middle') => lines.map((l, i) => `<text class="lb" x="${x}" y="${y + i * 17}" text-anchor="${anchor}">${l}</text>`).join('');
  const wire = (d, both = true, cls = '') => `<path class="w${cls}" d="${d}"${both ? ' marker-start="url(#dg-a)"' : ''} marker-end="url(#dg-a)"/>`;
  const map = `<div class="map"><svg viewBox="0 0 1020 450" role="img" aria-label="KontrolCore and KontrolCore Code exchange the same scenario files. Both can run on KontrolCore Server. KontrolCore and the Server connect to your own Hub for team work. KontrolCore Mobile gets alerts from KontrolCore and sends commands back, through ntfy.">
<defs><marker id="dg-a" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="head"/></marker></defs>
${[
    wire('M258 85H362', true, ' dash'), label(310, 62, ['alerts and', 'commands']), label(310, 104, ['via ntfy']),
    wire('M658 85H752'), label(705, 62, ['same', 'scenarios']),
    wire('M430 150L320 262'), label(360, 198, ['shared tests,', 'reviews'], 'end'),
    wire('M590 150L690 262'), label(628, 212, ['runs out,', 'results back'], 'end'),
    wire('M880 150L800 262', false), label(856, 212, ['runs'], 'start'),
    wire('M432 330H578'), label(505, 318, ['joins your team']),
    node(12, 22, 240, 'mobile', 'KontrolCore Mobile', ['Android app, free', 'Alerts and run or stop']),
    node(368, 22, 284, 'kontrolcore', 'KontrolCore', ['Build without code', 'Chrome and Edge']),
    node(758, 22, 250, 'code', 'KontrolCore Code', ['Scenario files and CLI', 'For developers']),
    node(128, 268, 298, 'hub', 'KontrolCore Hub', ['Team data and audit record', 'On a machine you own']),
    node(584, 268, 298, 'server', 'KontrolCore Server', ['Unattended runs, schedules', 'Windows and Linux']),
  ].join('\n')}
<text class="foot" x="510" y="436" text-anchor="middle">Your tests, results and team data stay on your own machines. Our licence service only checks your key.</text></svg></div>`;
  const cell = (text, tag) => `<td><p>${text}</p><span class="when">${tag}</span></td>`;
  const row = (slug, how, name, cells) => `<tr><th scope="row">${pi(slug)}<b>${how}</b><small>${name}</small></th>${cells.map(([t, w]) => cell(t, w)).join('')}</tr>`;
  const grid = `<div class="tablewrap"><table class="choose"><thead><tr><th><span class="sr">How you build</span></th><th scope="col">On your computer</th><th scope="col">With a team</th><th scope="col">On your own server</th></tr></thead><tbody>
${row('kontrolcore', 'Without code', 'KontrolCore', [['Record or list the steps. Test, debug and run.', 'Free to start'], ['Share scenarios and review every change, on your own Hub.', 'Pro'], ['Unattended runs and schedules, with results back to you.', 'Pro']])}
${row('code', 'With code', 'KontrolCore Code', [['Scenario files, an editor and the command line.', 'Beta with Pro'], ['Share the files and review changes in Git.', 'Your Git'], ['Run the same scenarios unattended.', 'Beta with Pro']])}
</tbody></table></div><p class="note">${pi('mobile')} KontrolCore Mobile adds alerts and run or stop commands on your phone, free.</p>`;
  return { map, grid };
}
