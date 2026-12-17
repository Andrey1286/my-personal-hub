(function() {
    var m = new Date().getMonth(); // 0 = январь, 11 = декабрь
    var season;
    if (m >= 0 && m <= 3) season = 2;        // янв–апр — коралл-бирюза
    else if (m >= 4 && m <= 7) season = 3;   // май–август — фиолет-персик
    else season = 1;                          // сентябрь–декабрь — текущий
    document.documentElement.setAttribute('data-season', season);
})();
