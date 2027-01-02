import Expo
import React
import ReactAppDependencyProvider
import UIKit

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?
  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?
  var reactNativeFactoryModuleName: String { "GyanSetu" }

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

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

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

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}
