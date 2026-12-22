(function () {
  'use strict';

  var chartRegistry = {};

  function isPlainObject(val) {
    return Object.prototype.toString.call(val) === '[object Object]';
  }

  function mergeDeep(target, source) {
    var out = Object.assign({}, target);
    if (!isPlainObject(source)) return out;
    Object.keys(source).forEach(function (key) {
      if (isPlainObject(source[key]) && isPlainObject(out[key])) {
        out[key] = mergeDeep(out[key], source[key]);
      } else {
        out[key] = source[key];
      }
    });
    return out;
  }

  window.SmartFin = {
    CHART_COLORS: {
      income: '#16A34A',
      expense: '#DC2626',
      teal: '#0FB5A6',
      navy: '#0B1F3A',
      amber: '#F59E0B',
      categories: [
        '#0FB5A6',
        '#0B1F3A',
        '#16A34A',
        '#DC2626',
        '#F59E0B',
        '#3B82F6',
        '#8B5CF6',
        '#EC4899',
        '#64748B',
        '#14B8A6',
      ],
    },

    // Format compact INR for chart axes
    formatCompactINR: function (val) {
      var num = Number(val) || 0;
      var abs = Math.abs(num);
      var sign = num < 0 ? '-' : '';
      if (abs >= 10000000) return sign + '₹' + (abs / 10000000).toFixed(1) + 'Cr';
      if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1) + 'L';
      if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(0) + 'k';
      return sign + '₹' + abs;
    },

    // Destroy a single chart instance by canvas ID
    destroyChart: function (canvasId) {
      if (chartRegistry[canvasId]) {
        chartRegistry[canvasId].destroy();
        delete chartRegistry[canvasId];
      }
      var canvas = document.getElementById(canvasId);
      if (canvas && typeof Chart !== 'undefined' && typeof Chart.getChart === 'function') {
        var existing = Chart.getChart(canvas);
        if (existing) existing.destroy();
      }
    },

    // Destroy all tracked chart instances
    destroyAllCharts: function () {
      Object.keys(chartRegistry).forEach(function (id) {
        if (chartRegistry[id]) {
          chartRegistry[id].destroy();
          delete chartRegistry[id];
        }
      });
    },

    // Shared Chart.js 4 renderer with instance registry and INR defaults
    renderChart: function (canvasId, config) {
      if (typeof Chart === 'undefined') return null;
      var canvas = document.getElementById(canvasId);
      if (!canvas) return null;

      window.SmartFin.destroyChart(canvasId);

      var defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              boxWidth: 12,
              padding: 12,
              font: { family: "'Inter', sans-serif", size: 12, weight: '500' },
              color: '#475569',
            },
          },
          tooltip: {
            backgroundColor: '#0B1F3A',
            padding: 10,
            titleFont: { family: "'Inter', sans-serif", size: 13 },
            bodyFont: { family: "'Inter', sans-serif", size: 12 },
            callbacks: {
              label: function (context) {
                var label = context.dataset && context.dataset.label ? context.dataset.label : (context.label || '');
                var rawVal = context.parsed && typeof context.parsed === 'object' ? context.parsed.y : context.parsed;
                var formatted = window.SmartFin.formatCurrency(Number(rawVal) || 0);
                return label ? label + ': ' + formatted : formatted;
              },
            },
          },
        },
      };

      var mergedConfig = Object.assign({}, config, {
        options: mergeDeep(defaultOptions, (config && config.options) || {}),
      });

      var ctx = canvas.getContext('2d');
      var instance = new Chart(ctx, mergedConfig);
      chartRegistry[canvasId] = instance;
      return instance;
    },

    // Format currency in Indian locale (INR)
    formatCurrency: function (amount, currency) {
      currency = currency || 'INR';
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2,
      }).format(amount);
    },

    // Format date
    formatDate: function (dateStr, options) {
      options = options || { day: '2-digit', month: 'short', year: 'numeric' };
      return new Date(dateStr).toLocaleDateString('en-IN', options);
    },

    // Show Bootstrap toast notification
    showToast: function (type, message) {
      var bgClass = type === 'success' ? 'bg-success' : type === 'error' ? 'bg-danger' : type === 'warning' ? 'bg-warning' : 'bg-info';
      var id = 'toast-' + Date.now();
      var $container = $('#toast-container');
      if (!$container.length) {
        $container = $('<div id="toast-container" class="position-fixed bottom-0 end-0 p-3" style="z-index:1100;"></div>');
        $('body').append($container);
      }
      var toastEl = $('<div>', {
        id: id,
        class: 'toast align-items-center text-white ' + bgClass + ' border-0',
        role: 'alert',
        'aria-live': 'assertive',
        'aria-atomic': 'true',
      });
      var content = $('<div>', { class: 'd-flex' });
      content.append($('<div>', { class: 'toast-body' }).text(message));
      content.append($('<button>', {
        type: 'button',
        class: 'btn-close btn-close-white me-2 m-auto',
        'data-bs-dismiss': 'toast',
        'aria-label': 'Close notification',
      }));
      toastEl.append(content);
      $container.append(toastEl);
      toastEl = toastEl[0];
      var toast = new bootstrap.Toast(toastEl, { delay: 4000 });
      toast.show();
      toastEl.addEventListener('hidden.bs.toast', function () { $(toastEl).remove(); });
    },

    // Generic API helper
    api: function (method, url, data) {
      var options = {
        method: method.toUpperCase(),
        url: url,
        contentType: 'application/json',
        data: data ? JSON.stringify(data) : undefined,
        xhrFields: { withCredentials: true },
      };
      return $.ajax(options);
    },
  };
})();
