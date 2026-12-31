export function About({ credits }: { credits?: boolean }) {
  return (
    <>
      <h1 className="page-title">{credits ? 'Credits' : 'About the club'}</h1>
      {!credits && (
        <section className="window">
          <h2 className="titlebar">About Rookvanta</h2>
          <div className="body">
            <p>Rookvanta is a small club for people who like chess and would like it to misbehave. Its five games are played on one screen or online with a party code.</p>
            <p>There is no computer opponent, no accounts and no ratings. An online table is deleted after a day without a move; a same-device match ends when you reload the page.</p>
            <p><a href="#modes">Take a seat at a table.</a></p>
          </div>
        </section>
      )}
      <section className="window">
        <h2 className="titlebar">Credits</h2>
        <div className="body">
          <ul>
            <li>Board, pieces, emblem and illustrations: drawn for Rookvanta as vector art.</li>
            <li>Built with React, TypeScript and Vite.</li>
            <li>Standard movement is checked against the chess.js library in the project tests.</li>
            <li>Typefaces: IM Fell English and Gentium Book Plus, from Google Fonts.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
