(function() {
    var m = new Date().getMonth(); // 0 = январь, 11 = декабрь
    var season;
    if (m >= 0 && m <= 2) season = 1;        // янв–март — текущий
    else if (m >= 3 && m <= 5) season = 2;   // апр–июнь — коралл-бирюза
    else if (m >= 6 && m <= 8) season = 3;   // июль–сентябрь — фиолет-персик
    else season = 1;                          // окт–дек — снова текущий
    document.documentElement.setAttribute('data-season', season);
})();
