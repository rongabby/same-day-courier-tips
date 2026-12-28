(function () {
  var form = document.querySelector("#courier-filters");
  var search = document.querySelector("#courier-search");
  var region = document.querySelector("#courier-region");
  var status = document.querySelector("#directory-status");
  var clearButton = document.querySelector("#courier-clear");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".courier-card"));
  var groups = Array.prototype.slice.call(document.querySelectorAll(".area-group"));
  if (!form || !search || !region || !status || cards.length === 0) return;

  function apply() {
    var query = search.value.trim().toLowerCase();
    var selected = region.value;
    var shown = 0;
    cards.forEach(function (card) {
      var text = (card.textContent || "").toLowerCase();
      var matchesQuery = query === "" || text.indexOf(query) !== -1;
      var matchesRegion = selected === "" || card.getAttribute("data-region") === selected;
      var visible = matchesQuery && matchesRegion;
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    groups.forEach(function (group) {
      var visibleCards = group.querySelectorAll(".courier-card:not([hidden])");
      group.hidden = visibleCards.length === 0;
    });
    var noun = shown === 1 ? "courier" : "couriers";
    status.textContent = shown === 0
      ? "No couriers match that search or region. Showing 0 of " + cards.length + "."
      : "Showing " + shown + " " + noun + " of " + cards.length + ".";
  }

  search.addEventListener("input", apply);
  region.addEventListener("change", apply);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    apply();
  });
  if (clearButton) {
    clearButton.addEventListener("click", function () {
      search.value = "";
      region.value = "";
      apply();
      search.focus();
    });
  }
})();
