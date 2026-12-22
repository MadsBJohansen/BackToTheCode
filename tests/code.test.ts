import { highlight } from '../src/ui/code';

describe('highlight', () => {
  it('farver Java som IntelliJ', () => {
    const h = highlight('java', '@GetMapping("/cars")\npublic List<Car> all() { return carService.findAll(); }', ['carService']);
    expect(h).toContain('<span class="t-ann">@GetMapping</span>');
    expect(h).toContain('<span class="t-str">&quot;/cars&quot;</span>');
    expect(h).toContain('<span class="t-kw">public</span>');
    expect(h).toContain('<span class="t-field">carService</span>');
    expect(h).toContain('<span class="t-fn">findAll</span>');
  });

  it('farver SQL-nøgleord uanset store og små bogstaver', () => {
    const h = highlight('sql', "select brand from car where brand = 'Fiat';");
    expect(h).toContain('<span class="t-kw">select</span>');
    expect(h).toContain(`<span class="t-str">&#39;Fiat&#39;</span>`);
  });

  it('escaper HTML, så koden ikke bliver kørt', () => {
    expect(highlight('html', '<p th:text="${x}">')).not.toContain('<p ');
  });
});
