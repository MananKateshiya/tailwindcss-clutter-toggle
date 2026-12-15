'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scanClassNames, countStaticClasses } = require('../src/classNameScanner');

test('clips basic double-quoted and single-quoted className attributes', () => {
  const code = `
    export function Card() {
      return (
        <div className="flex items-center justify-between p-4 bg-white">
          <span className='text-sm font-semibold text-gray-800'>Hello</span>
        </div>
      );
    }
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 2);

  assert.equal(matches[0].rawAttribute, 'className="flex items-center justify-between p-4 bg-white"');
  assert.equal(matches[0].rawValue, 'flex items-center justify-between p-4 bg-white');
  assert.equal(matches[0].kind, 'double');
  assert.equal(matches[0].classCount, 5);
  assert.equal(code.slice(matches[0].attrStart, matches[0].attrEnd), matches[0].rawAttribute);
  assert.equal(code.slice(matches[0].valueStart, matches[0].valueEnd), matches[0].rawValue);

  assert.equal(matches[1].rawAttribute, "className='text-sm font-semibold text-gray-800'");
  assert.equal(matches[1].rawValue, 'text-sm font-semibold text-gray-800');
  assert.equal(matches[1].kind, 'single');
  assert.equal(matches[1].classCount, 3);
});

test('handles template literals with nested interpolations and braces', () => {
  const code = `
    const Btn = ({ active }) => (
      <button
        onClick={handleClick}
        className={\`px-4 py-2 rounded \${active ? 'bg-blue-600 text-white' : 'bg-gray-200'}\`}
      >
        Click
      </button>
    );
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].kind, 'expression');
  assert.equal(matches[0].classCount, null);
  assert.match(matches[0].rawAttribute, /^className=\{`px-4 py-2/);
  assert.equal(code.slice(matches[0].attrStart, matches[0].attrEnd), matches[0].rawAttribute);
});

test('handles multi-line clsx / cn expressions with nested object literals', () => {
  const code = `
    export function Alert({ error }: { error: boolean }) {
      return (
        <section
          role="alert"
          className={cn(
            "flex flex-col gap-2 rounded-lg p-4",
            {
              "bg-red-50 text-red-900 border-red-200": error,
              "bg-emerald-50 text-emerald-900": !error
            }
          )}
        >
          Message
        </section>
      );
    }
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].kind, 'expression');
  assert.ok(matches[0].rawValue.includes('"bg-red-50 text-red-900 border-red-200": error'));
});

test('does not break on apostrophes or quotes inside JSX text content', () => {
  const code = `
    export function Copy() {
      return (
        <article className="prose max-w-none">
          <p className="text-base">It's a "great" day — don't worry!</p>
          <footer className="mt-4 text-xs text-slate-500">Done</footer>
        </article>
      );
    }
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 3);
  assert.deepEqual(
    matches.map((m) => m.rawValue),
    ['prose max-w-none', 'text-base', 'mt-4 text-xs text-slate-500']
  );
});

test('ignores className inside comments and JS string literals', () => {
  const code = `
    // <div className="ignored-line-comment" />
    /* <div className="ignored-block-comment" /> */
    const snippet = '<div className="ignored-string"></div>';
    const tpl = \`<span className="ignored-template"></span>\`;
    export const Real = () => <div className="real-class" />;
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].rawValue, 'real-class');
});

test('ignores similarly named attributes like data-className or myClassName', () => {
  const code = `
    <div
      data-className="nope"
      myClassName="nope-2"
      classNames="nope-3"
      className="yes-1"
    />
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].rawValue, 'yes-1');
});

test('finds className inside nested JSX passed as props and inside map expressions', () => {
  const code = `
    export function List({ items }: { items: string[] }) {
      return (
        <Card
          icon={<StarIcon className="w-5 h-5 text-yellow-400" />}
          className="p-4 border rounded"
        >
          <>
            {items.map((item) => (
              <li key={item} className="py-1 text-sm">
                {item}
              </li>
            ))}
          </>
        </Card>
      );
    }
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 3);
  assert.deepEqual(
    matches.map((m) => m.rawValue),
    ['w-5 h-5 text-yellow-400', 'p-4 border rounded', 'py-1 text-sm']
  );
});

test('handles TypeScript generics without losing JSX scanning', () => {
  const code = `
    export function GenericList<T extends { id: string }>({ rows }: { rows: Array<T> }) {
      const [selected, setSelected] = useState<T | null>(null);
      return (
        <ul className="divide-y divide-gray-200">
          {rows.map((row) => (
            <li key={row.id} className="px-3 py-2 hover:bg-gray-50">
              {row.id}
            </li>
          ))}
        </ul>
      );
    }
  `;

  const matches = scanClassNames(code);
  assert.equal(matches.length, 2);
  assert.deepEqual(
    matches.map((m) => m.rawValue),
    ['divide-y divide-gray-200', 'px-3 py-2 hover:bg-gray-50']
  );
});

test('supports minLength and custom attributes options', () => {
  const code = `<div className="p-2" class="flex items-center gap-4" />`;

  const filtered = scanClassNames(code, { minLength: 5 });
  assert.equal(filtered.length, 0);

  const custom = scanClassNames(code, { attributes: ['className', 'class'], minLength: 0 });
  assert.equal(custom.length, 2);
  assert.deepEqual(custom.map((m) => m.attributeName), ['className', 'class']);
});

test('countStaticClasses handles whitespace and empty strings', () => {
  assert.equal(countStaticClasses(''), 0);
  assert.equal(countStaticClasses('   \n\t  '), 0);
  assert.equal(countStaticClasses('flex  items-center\n  gap-2'), 3);
});
