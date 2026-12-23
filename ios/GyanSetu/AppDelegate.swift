import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  private var captureProtectionView: UIView?

  private func setCaptureProtectionVisible(_ visible: Bool) {
    DispatchQueue.main.async {
      guard let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene })
        .first?.windows.first else { return }
      if visible {
        if self.captureProtectionView == nil {
          let blur = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterial))
          blur.tag = 991827
          blur.frame = window.bounds
          blur.autoresizingMask = [.flexibleWidth, .flexibleHeight]
          window.addSubview(blur)
          self.captureProtectionView = blur
        }
      } else {
        self.captureProtectionView?.removeFromSuperview()
        self.captureProtectionView = nil
      }
    }
  }

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    NotificationCenter.default.addObserver(
      forName: UIScreen.capturedDidChangeNotification,
      object: nil,
      queue: .main
    ) { [weak self] _ in
      self?.setCaptureProtectionVisible(UIScreen.main.isCaptured)
    }
    NotificationCenter.default.addObserver(
      forName: UIApplication.userDidTakeScreenshotNotification,
      object: nil,
      queue: .main
    ) { [weak self] _ in
      self?.setCaptureProtectionVisible(true)
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
        self?.setCaptureProtectionVisible(false)
      }
    }
    true
  }
}
